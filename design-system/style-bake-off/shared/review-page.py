"""Generate one portable review page. Runtime needs local media only."""
import json
from html import escape
from pathlib import Path
from string import Template

shared = Path(__file__).resolve().parent
output = shared.parents[2] / 'output/style-bake-off'
output.mkdir(exist_ok=True, parents=True)
contract = json.loads((shared / 'scene-contract.json').read_text())
directions = json.loads((shared / 'directions.json').read_text())
descriptions = {
    'a': 'Светлый фон, журнальный заголовок и тонкие линии. Участники остаются на одной оси, пока задача движется от шага к шагу.',
    'b': 'Тёмное поле и контрастный маркер направляют взгляд по рельефу графа. В истории две параллельные области удерживают принадлежность результата запуску.',
    'c': 'Каждый тип участника получает форму и цвет. Карточки контекста появляются по одной, а две задачи разложены по отдельным областям.',
    'd': 'Прямоугольные дорожки и компактные подписи связывают схему с геометрией редактора. Реальный граф сменяется крупным планом статуса версии.',
}
short_titles = ['Маршрут', 'Контекст', 'Редактор Flow', 'Запуски и попытки']
clips = [s for s in contract['scenes'] if s['beat']]
scenes = [dict(id=s['id'], name=title, title=s['title'], start=s['start'], end=s['end'], frame=frame)
          for s, title, frame in zip(clips, short_titles, contract['keyframes'], strict=True)]
weights = [('Ясность объяснения', 25), ('Читаемость и иерархия', 15), ('Движение', 15),
           ('Эстетика', 15), ('Интеграция интерфейса', 10), ('Речь и визуал', 10),
           ('Переиспользование', 10)]
keys = list(descriptions)
score_path = output / 'scores.json'
scores = json.loads(score_path.read_text()) if score_path.exists() else {}
if scores:
    assert set(scores) == set(keys)
    for key in keys:
        assert len(scores[key]) == len(weights)
        assert all(type(v) is int and 0 <= v <= limit for v, (_, limit)
                   in zip(scores[key], weights, strict=True))
def public_json(data):
    return json.dumps(data, ensure_ascii=False).replace('<', '\\u003c')
def clock(t):
    return f'{int(t)//60}:{int(t)%60:02}'
def swatch(key):
    return (f'<span class="swatch" aria-hidden="true" style="--s:{directions[key]["bg"]};'
            f'--i:{directions[key]["active"]}">{key.upper()}</span>')
variants = []
for k in keys:
    variants.append(f'<button type="button" class="variant" data-key="{k}" '
                    f'aria-pressed="{str(k=="a").lower()}">{swatch(k)}'
                    f'<span lang="en">{escape(directions[k]["name"])}</span></button>')
chapter_buttons = []
for i,s in enumerate(scenes):
    chapter_buttons.append(f'<button type="button" class="chapter" data-id="{s["id"]}" '
                           f'aria-pressed="{str(i==0).lower()}"><small>{clock(s["start"])}–'
                           f'{clock(s["end"])}</small><span>{escape(s["name"])}</span></button>')
rows = []
for i,(label,limit) in enumerate(weights):
    cells = ''.join(f'<td>{scores[k][i] if scores else "—"}</td>' for k in keys)
    rows.append(f'<tr><th scope="row">{label}</th><td>{limit}</td>{cells}</tr>')
totals = ''.join(f'<td>{sum(scores[k]) if scores else "—"}</td>' for k in keys)
contacts = ''.join(f'<a href="contact-sheets/{k}.jpg">{k.upper()} · {escape(directions[k]["name"])}</a>'
                   for k in keys)
doc_links = [('report.md','Итоговый отчёт'), ('comparison.md','Сравнение концепций'),
             ('decision-package.md','Пакет на согласование'), ('narration-v6.md','Полный текст V6'),
             ('qa/summary.json','Технический протокол QA')]
doc_items = ''.join(f'<a href="{url}">{label}</a>' for url,label in doc_links)
cards = []
for k in keys:
    frame = f'keyframes/{k}-{scenes[0]["id"]}.jpg'
    lbl = f'{k.upper()} · {directions[k]["name"]}'
    cards.append(f'<figure><a class="frame-link" data-key="{k}" href="{frame}">'
                 f'<img src="{frame}" alt="{escape(lbl)} · Маршрут" loading="lazy"></a>'
                 f'<figcaption>{swatch(k)}<span lang="en">{escape(directions[k]["name"])}</span></figcaption></figure>')
model = {'concepts':{k:dict(name=directions[k]['name'],description=v) for k,v in descriptions.items()},
         'scenes':scenes}
model['concepts']['quad'] = dict(name='Синхронно',description='Вверху A и B, внизу C и D. Один таймкод и одна дорожка. Для чтения мелких подписей переключитесь на отдельную пробу.')
script = json.loads((output/'beats.json').read_text())
script_text = '<details class="script"><summary>Прочитать V6 целиком · план 5:13</summary>'
position = 0
for beat in script['beats']:
    end = position + beat['duration']
    script_text += (f'<h3><small>{clock(position)}–{clock(end)} · {beat["id"]}</small>'
                    f'{escape(beat["headline"])}</h3><p>{escape(beat["narration"])}</p>')
    position = end
script_text += '</details>'
decision = output / 'decision-package.md'
decision_excerpt = ''
if decision.is_file():
    decision_excerpt = ('<details><summary>Читать пакет на согласование</summary><pre>'
                        + escape(decision.read_text()) + '</pre></details>')
page = Template((shared / 'review-template.html').read_text()).substitute(
    script_text=script_text,variants=''.join(variants),chapters=''.join(chapter_buttons),frame_cards=''.join(cards),
    first_description=escape(descriptions['a']), score_rows=''.join(rows), score_totals=totals,
    score_caption=('Редакторские оценки четырёх экспортов по единой рубрике.'
                   if scores else 'Оценки появятся после сравнительного просмотра.'),
    contacts=contacts, docs=doc_items, model=public_json(model),decision_excerpt=decision_excerpt,
    first_time=str(scenes[0]['frame']).replace('.',','))
(output/'review.html').write_text(page)
print(output/'review.html')
