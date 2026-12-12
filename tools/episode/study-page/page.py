"""Build a private, offline screening page next to an episode’s beats.json."""
import argparse
from pathlib import Path
from html import escape
from hashlib import sha256
from urllib.parse import quote, unquote
from string import Template
import json
import os
import re
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('episode', type=Path, help='Local episode directory')
args = parser.parse_args()
PARTS = Path(__file__).resolve().parent
ROOT = PARTS.parents[2]
EP = args.episode.resolve()
HERE = EP / 'study'
ASSETS = HERE / 'page-assets'
if not (EP / 'beats.json').is_file():
    parser.error('Expected an episode directory containing beats.json')
if any(p.is_symlink() for p in (HERE, ASSETS, EP/'index.html')):
    parser.error('Study output must stay inside the episode')

def text(v):
    return escape(str(v if v is not None else ''))

def read_json(path, default):
    return json.loads(path.read_text(encoding='utf-8')) if path.is_file() else default

def stamp(t):
    m,s = divmod(int(float(t)+0.00001),60)
    return f'{m:02}:{s:02}'

def precise(t):
    m,ms = divmod(round(float(t)*1000),60000)
    return f'{m:02}:{ms//1000:02}.{ms%1000:03}'

def short(v):
    return f'{round(float(v), 2):g}'.replace('.', ',')

def local_url(name):
    rel,_,fragment = str(name).partition('#')
    if not rel or ':' in rel or rel.startswith('/'):
        return ''
    target = (EP/unquote(rel)).resolve()
    if not target.is_file():
        return ''
    if EP not in target.parents:
        if ROOT not in target.parents:
            return ''
        parts=target.relative_to(ROOT).parts
        if parts[0] not in {'curriculum','docs','knowledge','standards','design-system','narrative'} or 'private' in parts or target.suffix not in {'.md','.json'}:
            return ''
    return quote(os.path.relpath(target,EP),safe='/.-_')+('#'+quote(fragment) if fragment else '')

def reader_link(name, label):
    path = local_url(name)
    if not path:
        return text(label)
    switch = f' data-doc="{text(unquote(path))}"' if unquote(path) in docs else ''
    return f'<a href="{path}" target="_blank" rel="noopener"{switch}>{text(label)}</a>'

def inline(s):
    # Only episode files and local project references may become links. Other references are
    # kept as readable text. Never execute embedded HTML from review documents.
    chunks = re.split(r'(`[^`]+`|\*\*[^*]+?\*\*|!?\[[^\]]+\]\([^)]+\))',s)
    result = []
    for i,chunk in enumerate(chunks):
        if i%2==0:
            result.append(text(chunk))
        elif chunk.startswith('`'):
            result.append('<code>'+text(chunk[1:-1])+'</code>')
        elif chunk.startswith('**'):
            result.append('<strong>'+inline(chunk[2:-2])+'</strong>')
        else:
            title, path = chunk.lstrip('!')[1:-1].split('](',1)
            if local_url(path):
                result.append(reader_link(path,title))
            else:
                result.append(f'{text(title)} <span class="source">({text(path)})</span>')
    return ''.join(result)

def filmstrip():
    frames = []
    for shot in shots:
        key = shot['id']
        src = local_url(f'style-studies/{key}.jpg')
        if not src:
            continue
        title = text(shot.get('focus') or shot['beat'])
        frames.append(f'<a href="{src}" target="_blank" rel="noopener"><img src="{src}" alt="{title}" width="640" height="360"><span>{len(frames)+1:02} / {text(key)} · {title}</span></a>')
    return '<div class="filmstrip">'+''.join(frames)+'</div>' if frames else ''

def markdown(src):
    lines = src.splitlines()
    out = []
    i = 0
    while i < len(lines):
        s = lines[i].strip()
        i += 1
        if not s:
            continue
        if s.startswith('![') and '](study/frames/' in s and s.endswith(')'):
            label,path=s[2:-1].split('](',1)
            src=local_url(path)
            if not src:
                out.append(text(label))
                continue
            out.append(f'<a href="{src}" target="_blank" rel="noopener"><img class="inline-frame" alt="{text(label)}" src="{src}" width="960" height="540" loading="lazy"></a>')
        elif s.startswith('```'):
            buf = []
            while i < len(lines) and not lines[i].startswith('```'):
                buf.append(lines[i]); i+=1
            i+=1
            out.append('<pre>'+text('\n'.join(buf))+'</pre>')
        elif re.match(r'^#{1,6} ',s):
            level = min(4,len(s.split(' ',1)[0]))
            out.append(f'<h{level}>'+inline(s.split(' ',1)[1])+f'</h{level}>')
        elif s.startswith('|'):
            rows = [s]
            while i < len(lines) and lines[i].strip().startswith('|'):
                rows.append(lines[i].strip()); i += 1
            out.append('<div class="table-wrap"><table>')
            for ri,row in enumerate(rows):
                if re.fullmatch(r'[|\s:-]+',row):
                    continue
                tag = 'th' if ri==0 else 'td'
                cells = re.split(r'(?<!\\)\|',row.strip('|'))
                out.append('<tr>'+''.join(f'<{tag}>'+inline(c.strip().replace(r'\|','|'))+f'</{tag}>' for c in cells)+'</tr>')
            out.append('</table></div>')
        elif re.match(r'^[-*] ',s):
            out.append('<p class="bullet">'+inline(s[2:])+'</p>')
        elif s.startswith('> '):
            out.append('<blockquote>'+inline(s[2:])+'</blockquote>')
        elif s in ('---','***'):
            out.append('<hr>')
        else:
            out.append('<p>'+inline(s)+'</p>')
    return '\n'.join(out)

def install_fonts():
    ASSETS.mkdir(parents=True,exist_ok=True)
    fontdir = ROOT / 'node_modules/@fontsource/inter'
    rules = []
    for weight in (400,600,800):
        for subset,code in [('latin','U+0000-024F,U+2000-206F,U+20AC,U+2190-21FF'),('cyrillic','U+0400-052F,U+2116')]:
            file = f'inter-{subset}-{weight}-normal.woff2'
            src, dst = fontdir/'files'/file,ASSETS/file
            if dst.is_symlink():
                parser.error('Font output must stay inside the episode')
            if src.is_file() and (not dst.is_file() or dst.read_bytes()!=src.read_bytes()):
                shutil.copyfile(src,dst)
            if dst.is_file():
                rules.append(f'@font-face{{font-family:Inter;src:url("study/page-assets/{file}") format("woff2");font-display:swap;font-weight:{weight};unicode-range:{code}}}')
    if (fontdir/'LICENSE').is_file():
        license_file = ASSETS/'Inter-OFL.txt'
        if license_file.is_symlink():
            parser.error('License output must stay inside the episode')
        shutil.copyfile(fontdir/'LICENSE', license_file)
    return '\n'.join(rules)

def frame(shotid):
    return local_url(f'study/frames/{shotid}.jpg')

def time_button(shot):
    return f'<button type="button" class="jump" data-go="{text(shot["id"])}" title="Смотреть с {precise(shot["start"])}"><time>{stamp(shot["start"])}</time><span>{text(shot["id"])}</span></button>'

def script(beat, group):
    speech = beat['narration']
    # Preserve the canon verbatim even if a director's shot splits a sentence.
    compact = lambda s: re.sub(r'\s+',' ',s).strip()
    if not group or compact(' '.join(s['line'] for s in group)) != compact(speech):
        print(f'{beat["id"]} — показываю канон целиком, разбивка на реплики отличается')
        return '<p class="uncut">'+text(speech)+'</p>'
    return ''.join(f'<div class="line" data-current="{text(s["id"])}">{time_button(s)}<p>{text(s["line"])}</p></div>' for s in group)

def card(s):
    shotid = text(s['id'])
    img = frame(s['id'])
    preview = (f'<button class="still" data-zoom="{shotid}" aria-label="Увеличить кадр {shotid}">'
               f'<img src="{img}" width="640" height="360" alt="{text(s.get("focus"))}"><span aria-hidden="true">⤢</span></button>') if img else ''
    labels = [('composition','Композиция'),('focus','Фокус'),('camera','Камера'),('choreography','Движение'),('type','Текст на экране'),('incoming','Вход'),('outgoing','Выход'),('components','Компоненты'),('assets','Материалы'),('limit','Граница показа'),('emphasis','Акцент в речи'),('pause','Пауза')]
    dl = [f'<dt>Интервал</dt><dd>{precise(s["start"])}–{precise(s["end"])}</dd>']
    for key,label in labels:
        val = s.get(key)
        if val is None: continue
        if key=='pause' and isinstance(val,(float,int)):
            val = short(val)+' с'
        if isinstance(val,list): val=', '.join(map(str,val))
        dl.append(f'<dt>{label}</dt><dd>{text(val)}</dd>')
    comments = ''.join(f'<p class="attention"><strong>{text(note["area"])}</strong><br>{text(note["note"])}</p>' for note in notes if note.get('shot')==s['id'] and note['status']=='open')
    return f'''<article class="card" data-current="{shotid}">
    <div class="shotline">{time_button(s)}<span>{text(s["family"])}</span><small>{short(s["duration"])} с</small></div>
    {preview}<p class="action">{text(s.get("action"))}</p><p class="spoken">{text(s.get("line"))}</p>
    {comments}<details><summary>Постановка плана</summary><dl>{''.join(dl)}</dl></details></article>'''

def issue(note):
    shot = by_id.get(note.get('shot',''))
    link = time_button(shot) if shot else f'<span>{text(note.get("shot",""))}</span>'
    return f'<article class="issue"><div class="shotline">{link}<strong>{text(note.get("area"))}</strong></div><p>{text(note["note"])}</p></article>'

def docs_list(paths):
    return ''.join(f'<li>{reader_link(path,docs.get(path,path))}</li>' for path in paths if local_url(path))

data = read_json(EP/'beats.json',{})
code = data.get('academy',{}).get('episode_id') or EP.name
shots = read_json(HERE/'shots.json',[])
timing = shots or read_json(HERE/'timing.json',[])
notes = read_json(HERE/'issues.json',[])
by_id = {shot['id']:shot for shot in shots}
groups = [
    ('К просмотру',{'pre-production-report.md':'Отчёт о подготовке', 'decisions.md':'Вопросы на согласование','brief.md':'Бриф эпизода','learning-objectives.md':'Учебные цели'}),
    ('Сценарий',{'script.md':'Полный сценарий','narration.md':'Дикторский текст','voice-direction.md':'Речь и произношение','narrative-strategy.md':'Драматургия эпизода'}),
    ('Постановка',{'directors-treatment.md':'Режиссёрский замысел','treatment.md':'Режиссёрский замысел','visual-direction.md':'Визуальное решение','shot-list.md':'Список планов','shot-storyboard.md':'Раскадровка по планам','storyboard.md':'Карта смысловых блоков','motion-plan.md':'План движения','product-demonstration-plan.md':'Показ платформы','asset-production-plan.md':'План подготовки материалов'}),
    ('Проверка',{'technical-review.md':'Техническая рецензия','creative-review.md':'Творческая рецензия','research.md':'Продуктовые источники и ограничения','editorial-review.md':'Редакторская рецензия','learning-review.md':'Редакторская и образовательная рецензии','editing-review.md':'Монтажная рецензия'})
]
docs = {path:title for _,g in groups for path,title in g.items() if local_url(path)}
extra = [p for p in sorted(EP.glob('*.md')) if p.name not in docs and p.name!='qa-report.md' and local_url(p.name)]
if extra:
    extra_docs = {p.name:re.sub('^#+ ','',p.read_text().splitlines()[0]) if p.stat().st_size>0 else p.stem for p in extra}
    docs.update(extra_docs)
    groups.append(('Дополнительно',extra_docs))
contents = ''.join(f'<section><h3>{name}</h3><ul>{docs_list(entries)}</ul></section>' for name,entries in groups if any(p in docs for p in entries))
raw = ['beats.json','sources.json','platform-lock.json','recording-plan.json','assets.json','technical-review.json','study/timing.json','study/shots.json','study/issues.json','study/animatic.mp4','study/contact.jpg','study/qa/verified.json','style-studies/study-manifest.json']
contents += f'<section><h3>Исходные файлы</h3><ul>{docs_list(raw)}</ul></section>'
gallery = filmstrip()
full_docs = ''.join(f'<template data-file="{text(p)}"><article class="paper">{gallery if p=="visual-direction.md" else ""}{markdown((EP/p).read_text(encoding="utf-8"))}</article></template>' for p in docs)
chapters, transcript, storyboard, options = [],[],[],[]
for i,beat in enumerate(data['beats']):
    bid = beat['id']
    group = [s for s in timing if s['beat']==bid]
    first = group[0] if group else {}
    shotid = text(first.get('id',bid))
    title = text(beat.get('headline') or beat['purpose'])
    start = first.get('start',sum(b['duration'] for b in data['beats'][:i]))
    img = frame(first.get('id',''))
    thumb = f'<img src="{img}" width="176" height="99" alt="">' if img else ''
    options.append(f'<option value="{shotid}">{stamp(start)} · {title}</option>')
    chapters.append(f'''<button data-go="{shotid}" data-beat="{text(bid)}" data-caption="{title}" title="{title}" aria-label="{i+1}. {title}, {stamp(start)}">
        <span class="thumb">{thumb}</span><time>{stamp(start)}</time><span class="name">{title}</span></button>''')
    heading = f'<h2 data-heading="{shotid}"><span>{i+1:02}</span>{title}</h2>'
    transcript.append(f'<section>{heading}{script(beat,group)}</section>')
    storyboard.append(f'<section>{heading}{"".join(card(s) for s in group if s["id"] in by_id)}</section>')
opened = [item for item in notes if item['status']=='open']
resolved = [item for item in notes if item['status']=='resolved']
issues = ''.join(issue(n) for n in opened)
if not issues:
    issues = '<p>Открытых замечаний в списке нет.</p>' if (HERE/'issues.json').is_file() else '<p>Рецензирование продолжается.</p>'
if resolved:
    issues += f'<details class="closed"><summary>Исправлено · {len(resolved)}</summary>{"".join(issue(n) for n in resolved)}</details>'
review_links = docs_list(name for name in docs if name.endswith('-review.md'))
if review_links:
    issues += f'<section class="gate"><h3>Рецензии</h3><ul>{review_links}</ul></section>'
decisions = ''
for idx,(name,desc,paths) in enumerate([
    ('Зритель и результат','Кому адресован эпизод и что зритель сможет объяснить после просмотра?',['brief.md','learning-objectives.md']),
    ('Полный сценарий','Согласны ли вы с ходом рассказа, формулировками и границами показа продукта?',['script.md','narration.md','technical-review.md']),
    ('Постановка эпизода','Подходят ли раскадровка, движение и способ показа интерфейса?',['visual-direction.md','shot-storyboard.md','motion-plan.md'])],1):
    decisions+=f'<section class="gate"><small>Gate {idx}</small><h3>{name}</h3><p>{desc}</p><ul>{docs_list(paths)}</ul></section>'
poster = next((local_url(f'style-studies/{s["id"]}.jpg') for s in shots
               if local_url(f'style-studies/{s["id"]}.jpg')), '')
poster = poster or next((frame(s['id']) for s in shots if frame(s['id'])),'')
movie = local_url('study/animatic.mp4')
video = f'<video id="film" aria-label="Исследовательский аниматик {text(code)}" controls playsinline preload="metadata" poster="{poster}" src="{movie}"></video>' if movie else '<div id="pending">Видео готовится</div>'
ctx = {
    'css': install_fonts()+'\n'+(PARTS/'review.css').read_text(),
    'js': (PARTS/'review.js').read_text(),
    'title': text(data['project']['title']),
    'episode':text(code),
    'version':text(data.get('academy',{}).get('candidate','Черновик')),
    'duration':precise(shots[-1]['end'] if shots else data['project']['target_duration']).rstrip('0').rstrip('.').replace('.',','),
    'video':video,
    'chapters':''.join(chapters),'options':''.join(options),'script':''.join(transcript),'board':''.join(storyboard),
    'issues':issues, 'count':str(len(opened)) if opened else '', 'decisions':decisions,
    'packet':reader_link('decisions.md','Вопросы на согласование') if 'decisions.md' in docs else '',
    'docs':contents, 'full_docs':full_docs,
    'timing':json.dumps([{k:s[k] for k in ('id','beat','start','end')} for s in timing],ensure_ascii=False).replace('<','\\u003c'),
    'hash':sha256((EP/'beats.json').read_bytes()).hexdigest()[:12],
    'brief':reader_link('brief.md','Бриф') if 'brief.md' in docs else '',
    'report':reader_link('pre-production-report.md','Отчёт') if 'pre-production-report.md' in docs else '',
}
(EP/'index.html').write_text(Template((PARTS/'screen.html').read_text()).substitute(ctx),encoding='utf-8')
print(f'{code} {ctx["version"]} · {len(shots)} планов · {len(opened)} открытых замечаний · {len(docs)} документов · {movie or "без MP4"}')
