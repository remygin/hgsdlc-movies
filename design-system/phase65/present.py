"""Private offline review page. Read the script directly from its single source."""
from pathlib import Path
import json,html,hashlib
D=Path(__file__).resolve().parent
R=D.parents[1]
O=R/'output/phase65'
F=R/'.local/narrative/E02/v6.5/beats.json'
script=json.loads(F.read_text())
bits=script['beats']
qa=json.loads((O/'qa/verified.json').read_text())
assert hashlib.sha256((O/'review.mp4').read_bytes()).hexdigest()==qa['sha256']
dur=script['project']['target_duration']
body=''
for i,b in enumerate(bits):
    paras=''.join('<p>'+html.escape(part)+'</p>' for part in b['narration'].split('\n\n'))
    body+=f'<section><aside>{i+1:02d} / 07<br><strong>{html.escape(b["headline"])}</strong></aside><div>{paras}</div></section>'
buttons=''.join(f'<button data-t="{t}">{round(t):02d} с · {title}</button>' for t,title in [(0,'Сессии'),(3.8,'Команда'),(14.6,'Сценарий'),(19.26,'Файл'),(22.28,'Редактор'),(26.17,'Исполнение')])
(O/'index.html').write_text(f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Как работает Human Guided SDLC · E02</title><style>
*{{box-sizing:border-box}}html{{color-scheme:dark}}body{{margin:0 auto;background:#001012;color:#f5f6fa;font:17px/1.53 -apple-system,BlinkMacSystemFont,Arial,sans-serif;max-width:1160px;padding:3vw 5vw 6vw}}
header,nav,footer{{display:flex;align-items:center;gap:14px;flex-wrap:wrap}}header{{justify-content:space-between;font-weight:600}}
header span,aside{{color:#78ff60;font-variant-numeric:tabular-nums}}h1,h2{{letter-spacing:-.052em;line-height:1.04;font-weight:600}}h1{{font-size:clamp(38px,5.7vw,72px);margin:38px 0 24px}}h1 span{{background:linear-gradient(100deg,#76ff2d,#01f4ff);background-clip:text;color:transparent}}h2{{font-size:clamp(31px,4vw,48px);margin-top:76px;margin-bottom:12px}}
video{{display:block;width:100%;aspect-ratio:16/9;background:#001417;border-radius:12px}}button,a{{font:inherit;color:#56eaf6;text-underline-offset:4px}}button{{border:none;cursor:pointer;background:none;padding:6px 0}}button:hover,button:focus,a:hover{{color:#78ff60}}nav{{margin:13px 0;font-size:15px;justify-content:space-between}}
section{{border-top:1px solid #1b4144;padding:28px 0 14px;display:grid;grid-template-columns:24% 1fr;gap:5%}}aside{{font-size:15px}}aside strong{{display:block;color:#def7f8;font-weight:500;line-height:1.28;margin-top:8px;font-size:20px;letter-spacing:-.026em}}
p{{margin:0 0 1.15em;font-size:clamp(18px,1.8vw,22px);letter-spacing:-.012em}}.note,footer{{color:#accccd;font-size:16px}}footer{{border-top:1px solid #1b4144;padding-top:24px}}
@media(max-width:680px){{section{{display:block}}aside{{margin-bottom:20px}}nav{{justify-content:flex-start;gap:4px 16px}}header{{font-size:14px}}}}
</style></head>
<body><header><span>Academy &nbsp; / &nbsp; E02</span><a href="#script">Полный текст V6.5 ↓</a></header>
<h1>Как работает Human Guided <span>SDLC</span></h1>
<video controls playsinline preload="metadata" poster="cover.jpg" src="review.mp4"></video>
<nav>{buttons}</nav>
<p class="note">Видеопроба · 33,10 с · локальный голос Milena. Передача файла условна. В редакторе показана настройка учебного Flow. Запуск не создавался.</p>
<h2 id="script">Полный текст на согласование</h2>
<p class="note">From AI Agents to AI Engineering · V6.5 · около {dur//60}:{dur%60:02d} по оценке. В пробе звучит только первая часть. Заголовки сцен помогают ориентироваться в тексте.</p>
{body}
<footer><a href="review.mp4">MP4</a><a href="contact.jpg">Контактный лист</a><a href="../../.local/narrative/E02/v6.5/narration.md">Сценарий V6.5</a><a href="../phase64/index.html">Проба V6.4</a><a href="../../design-system/phase65/README.md">Разбор и QA</a></footer>
<script>const v=document.querySelector('video');for(const b of document.querySelectorAll('button'))b.onclick=()=>{{v.currentTime=Number(b.dataset.t);v.play()}}</script></body></html>''')
