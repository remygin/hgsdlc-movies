"""A local review page. Reference thumbnails stay in the research folder."""
from pathlib import Path
import subprocess as sp,json,shutil
D=Path(__file__).resolve().parent
O=D.parents[1]/'output/phase63'
for font in (D/'composition/assets').glob('inter*600*.woff2'):
    shutil.copyfile(font,O/'assets'/font.name)
frames=sorted((O/'frames').glob('*.jpg'))
proof=json.loads((O/'qa/verified.json').read_text())
refs=[('Converge AI Launch','converge-ai-launch',6,4,1,'При отъезде видно, что у каждого инженера свой чат. Фигурки и столы сохраняют общий масштаб и свет.'),
      ('Tabletop Launch','table-top-launch',3,9,3,'Фраза освобождает место для сообщения. На развороте появляется жёлтый листок. По трём отверстиям его можно узнать даже в общем плане.'),
      ('Cursor iOS','cursor-ios',2,7,9,'Редактор остаётся справа. Смена портрета слева совпадает с переводом фокуса на следующий узел.')]
def ff(*args):sp.run(['ffmpeg','-loglevel','error','-y',*map(str,args)],check=True)
refdir=O/'references/analysis'
cards=''
for title,name,count,i,j,description in refs:
    ff('-i',refdir/(name+'-01.jpg'),'-vf',f'crop=262:148:{i%5*264}:{i//5*150}','-q:v',1,refdir/(name+'-excerpt.jpg'))
    contacts=''.join(f'<a href="references/analysis/{name}-{k+1:02d}.jpg">{k*25}–{min((k+1)*25,[128,63,39][[6,3,2].index(count)])} с</a> ' for k in range(count))
    if count==3: contacts+='<a href="references/analysis/tabletop-end.jpg">51–66 с</a>'
    stamp=frames[j].stem.split('-')[1].replace('.',',')
    cards+=f'''<section><h3><a href="https://showreel.design/launch/{name}/">{title} ↗</a></h3>
    <div class="pair"><figure><img alt="{title}" src="references/analysis/{name}-excerpt.jpg"><figcaption>Референс · около {i+0.5:g} с</figcaption></figure>
    <figure><a href="frames/{frames[j].name}"><img alt="Кадр пробы" src="frames/{frames[j].name}"></a><figcaption>E02 · {stamp} с</figcaption></figure></div>
    <p>{description}</p><div class="links">Контактные листы &nbsp; {contacts}</div></section>'''
keys=''.join(f'<a href="frames/{f.name}"><img src="frames/{f.name}" alt="Кадр {f.stem}">{f.stem.split("-")[1].replace(".",",")} с</a>' for f in frames)
prev=''.join(f'<a href="../phase62/review/{k}-hero.mp4"><img src="../phase62/review/{k}-hero-key.jpg" alt="{k}">{k} · {lab}</a>' for k,lab in [('E','Траектория'),('F','Типографика'),('G','Редактор')])
(O/'index.html').write_text(f'''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>E02 · Где пример?</title><style>
@font-face{{font-family:Inter;src:url(assets/inter-cyrillic-600-normal.woff2);unicode-range:U+0400-052F}}
@font-face{{font-family:Inter;src:url(assets/inter-latin-600-normal.woff2);unicode-range:U+0000-024F}}
*{{box-sizing:border-box}}body{{margin:0 auto;width:min(92%,1130px);background:#faf8f3;color:#162342;font:18px/1.48 Arial,sans-serif;padding:32px 0 96px}}
h1,h2,h3,header{{font-family:Inter,Arial,sans-serif;font-weight:600;letter-spacing:-.05em;line-height:1.04}}
h1{{font-size:clamp(58px,8vw,112px);margin:38px 0 24px}}h2{{font-size:clamp(36px,5vw,62px);margin-top:76px}}h3{{font-size:30px}}
header,.links,nav{{display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:16px;letter-spacing:0}}header{{justify-content:space-between}}
a{{color:#2445ce;text-decoration:none}}a:hover{{text-decoration:underline}}
video,img{{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:white;border-radius:12px;margin-bottom:8px}}
video{{box-shadow:0 12px 42px #232b4817}}p{{max-width:760px}}section{{padding-bottom:24px;border-bottom:1px solid #16234238}}
.pair,.tiles,.three{{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}}.tiles{{grid-template-columns:repeat(5,minmax(0,1fr))}}.three{{grid-template-columns:repeat(3,minmax(0,1fr))}}
figure{{margin:0}}figcaption,.tiles,.three{{font-size:15px}}small{{overflow-wrap:anywhere}}@media(max-width:680px){{.tiles{{grid-template-columns:1fr 1fr}}.pair,.three{{grid-template-columns:1fr}}}}
</style></head><body>
<header>HGSDLC Academy &nbsp; / &nbsp; 6.3<nav><a href="#keys">Кадры</a><a href="#references">Референсы</a><a href="#compare">E–G</a></nav></header>
<h1>Где пример<span style="color:#304fee">?</span></h1>
<video aria-label="Фрагмент E02" controls playsinline preload="metadata" poster="frames/{frames[1].name}" src="review.mp4"></video>
<p><a href="review.mp4">Открыть MP4</a> &nbsp; 24 с · 1920 × 1080 · 30 кадров/с · Черновой голос Milena</p>
<p>Правка уже в репозитории. Как коллеге найти пример из вашего чата? Следите за листком с отметкой 11:00. В конце видна настройка двух шагов в редакторе Flow. Синяя рамка добавлена при монтаже.</p>
<h2 id="keys">Десять кадров</h2><div class="tiles">{keys}</div>
<h2 id="references">Три ориентира</h2>{cards}
<h2 id="compare">Что осталось от E–G</h2><div class="three">{prev}</div>
<p>Вместо абстрактного сигнала теперь движется конкретный пример. Крупный набор уступает место миниатюрам, а в редакторе остаются видны обе роли. По сравнению с референсами фигуркам пока недостаёт живых жестов, а экран показывает одно состояние.</p>
<nav><a href="rough.mp4">Первый монтаж</a><a href="review.jpg">Вся проба по секундам</a><a href="qa/verified.json">Проверки</a></nav><p><small>SHA-256 · {proof['sha256']}</small></p></body></html>''')
ff('-pattern_type','glob','-i',O/'frames/*.jpg','-vf','scale=520:-1,tile=2x5:padding=4:color=0x202337','-frames:v',1,'-q:v',2,O/'keys.jpg')
