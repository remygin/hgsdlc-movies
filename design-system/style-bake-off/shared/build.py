"""Generate four editable HyperFrames projects from one scene and timing contract."""
from pathlib import Path
import json
import shutil
import sys
from html import escape
from graphics import FLOW, card, circle, context, flow, history, icon, line, path, poster, rect, txt
shared=Path(__file__).resolve().parent
study=shared.parent
repo=study.parent.parent
media=repo/'output/style-bake-off'
data=json.loads((shared/'scene-contract.json').read_text())
directions=json.loads((shared/'directions.json').read_text())
ui_image=media/'ui/flow-editor.png'
js=json.dumps

class Scene:
    def __init__(self,id_,p):
        self.id=id_
        self.p=p
        self.tweens=[]
        self.animated=set()
    def tween(self,id_,start,before,after,duration=None,ease=None):
        target=f'#{id_}'
        opts={'duration':duration if duration is not None else self.p['duration'],'ease':ease or self.p['ease'],**after}
        if any((id_, prop) in self.animated for prop in before):
            opts["immediateRender"]=False
        self.animated.update((id_, prop) for prop in before)
        self.tweens.append(f'tl.fromTo({js(target)}, {js(before)}, {js(opts)}, {start});')
    def reveal(self,id_,t,travel=True):
        x,y=self.p['entry'] if travel else (0,0)
        self.tween(id_,t,{'opacity':0,'x':x,'y':y},{'opacity':1,'x':0,'y':0})
    def write(self,folder,html):
        (folder/f'{self.id}.html').write_text(f'''<template>
  <section id="{self.id}-plate" class="plate" data-composition-id="{self.id}" data-width="1920" data-height="1080">
    {html}
  </section>
  <script>
    const tl = gsap.timeline({{paused:true}});
    {chr(10).join(self.tweens)}
    window.__timelines["{self.id}"] = tl;
  </script>
</template>
''')

def mast(k,p,section):
    mark='<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">'+path('M4 33 V11 H13 V20 H27 V11 H38 V33 H29 V25 H15 V33 Z',p['active'],2,p['active'])+'</svg>'
    return f'<div class="mast"><div class="wordmark">{mark}<span>HGSDLC <b>Academy</b></span></div><div class="edition">E02 &nbsp; / &nbsp; {section}</div></div>'

def header(id_,headline,tag):
    return f'<header class="heading" id="{id_}-heading"><div class="eyebrow">{tag}</div><h2>{headline}</h2></header>'

def diagram(out):
    return f'<svg class="diagram" viewBox="-12 -8 1660 542" xmlns="http://www.w3.org/2000/svg" aria-label="Учебная схема">{out}</svg>'

def opening(k,p,sc,final):
    if final:
        question='Где исправленный<br>пример?'
        subtitle='Запуск → шаг → вторая попытка'
        side=rect(95,150,510,232,p['panel'],p['rule'],p['radius'],3)
        side+=txt(132,209,'RUN 01   /   ПРИМЕРЫ',24,p['muted'],600,face='Mono')
        side+=line([(132,242),(562,242)],p['rule'])
        side+=icon('artifact',169,305,37,p['active'],p['panel'])+txt(229,318,'С 11:00 можно',39,p['ink'],700)
    else:
        question='Как работает<br><em>HGSDLC</em>'
        subtitle='От задачи до результата шага'
        side=poster(k,p)
    sc.reveal(sc.id+'-hero',0.02)
    sc.tween(sc.id+'-art',0,{'scale':0.92 if k in 'bc' else 1,'x':48 if k=='d' else 0,'rotation':-4 if k=='b' else 0,'opacity':0.25,'transformOrigin':'50% 50%'},{'scale':1,'x':0,'rotation':0,'opacity':1},1.05)
    sc.reveal(sc.id+'-deck',0.44)
    return mast(k,p,'Проверка понимания' if final else 'Как работает HGSDLC')+f'<div class="hero" id="{sc.id}-hero"><div class="eyebrow">{"MeetingRoom · результат" if final else p["name"]}</div><h1>{question}</h1><p id="{sc.id}-deck">{subtitle}</p></div><svg class="heroart" id="{sc.id}-art" viewBox="0 0 700 550">{side}</svg>'

def real_ui(k,p,sc):
    settings={
        'a':(980,467,1.08,2.52), 'b':(1090,475,1.22,2.74),
        'c':(1000,470,1.12,2.55), 'd':(1180,504,1.30,2.94)}
    width,height,s0,s1=settings[k]
    # The bitmap is 2x device scale. The overlay uses the recorded CSS coordinates.
    graph=(593,376); version=(223,254)
    x0=width/2-s0*graph[0];y0=height/2-s0*graph[1]
    # Clamp the camera to the actual bitmap; retain a left-hand orientation anchor.
    x1=min(0,width*0.49-s1*version[0]);y1=min(0,height/2-s1*version[1])+dict(a=32,b=52,c=36,d=60)[k]
    sc.tween('ui-stage',0,{'opacity':0,'y':20 if k in 'ac' else 0,'scale':0.96 if k=='b' else 1},{'opacity':1,'y':0,'scale':1},0.45)
    sc.tween('ui-camera',4.38,{'x':x0,'y':y0,'scale':s0,'transformOrigin':'0 0'},{'x':x1,'y':y1,'scale':s1},1.5,'power2.inOut' if k=='c' else p['ease'])
    sc.tween('ui-highlight',5.75,{'opacity':0},{'opacity':1},0.40)
    sc.tween('ui-pointer',5.53,{'opacity':0,'x':19,'y':16},{'opacity':1,'x':0,'y':0},0.45)
    sc.tween('ui-note1',4.36,{'opacity':1},{'opacity':0},0.35)
    sc.reveal('ui-note2',5.13)
    html=f'''<div class="uistage" id="ui-stage">
      <div class="viewport" data-layout-allow-overflow style="width:{width}px;height:{height}px">
        <div id="ui-camera"><img src="assets/flow-editor.png" width="1440" height="900" alt="Редактор опубликованной версии"/>
        <div id="ui-highlight"></div><svg id="ui-pointer" viewBox="0 0 20 24">{path("M2 2 L16 14 L10 14 L13 21 L9 23 L6 16 L2 20 Z",p['panel'],1.2,p['active'])}</svg></div>
      </div>
      <div class="ui-aside" style="left:{width+48}px"><div class="eyebrow">Редактор Flow</div>
      <div class="ui-note" id="ui-note1"><strong>Граф</strong><span>Подготовить примеры<br>↓<br>Проверить примеры</span></div>
      <div class="ui-note" id="ui-note2"><strong>Версия 0.1</strong><span><b>published</b><br>Опубликована</span></div></div></div>'''
    return html

def body(k,p,sc):
    name=sc.id
    if name in ('title','end'):
        return opening(k,p,sc,name=='end')
    chapters={'workflow':('Участники процесса','Кто выполняет следующий шаг','Учебный пример инженерного процесса'),
              'context':('Контекст агента','Что получает агент','Настройка AI-шага · учебная схема'),
              'ui':('Редактор Flow','Где видна версия сценария','Реальный интерфейс · HGSDLC 2.4.0'),
              'attempts':('История запуска','Как найти исправленный пример','MeetingRoom · учебный пример')}
    section,title,tag=chapters[name]
    sc.reveal(name+'-heading',0)
    lead=mast(k,p,section)+header(name,title,tag)
    if name=='workflow':
        out,points=flow(k,p)
        starts=[node['activate'] for node in FLOW]
        for i,t in enumerate(starts):
            sc.tween(f'flow-ring{i}',t,{'opacity':0},{'opacity':1},0.25)
            if i<len(starts)-1:
                nxt=starts[i+1]
                sc.tween(f'flow-ring{i}',nxt,{'opacity':1},{'opacity':0},0.22)
                sc.tween(f'flow-edge{i}',max(0,nxt-0.56),{'opacity':0},{'opacity':1},0.45)
                x,y=points[i];xx,yy=points[i+1]
                depart=max(0,nxt-0.64)
                sc.tween(f'flow-packet{i}',depart,{'opacity':0},{'opacity':1},0.08)
                if k=='d' and yy!=y:
                    sc.tween(f'flow-packet{i}',depart,{'x':0,'y':0},{'x':(xx-x)/2,'y':0},0.2)
                    sc.tween(f'flow-packet{i}',depart+0.20,{'x':(xx-x)/2,'y':0},{'x':(xx-x)/2,'y':yy-y},0.17)
                    sc.tween(f'flow-packet{i}',depart+0.37,{'x':(xx-x)/2,'y':yy-y},{'x':xx-x,'y':yy-y},0.20)
                else: sc.tween(f'flow-packet{i}',depart,{'x':0,'y':0},{'x':xx-x,'y':yy-y},0.56)
                sc.tween(f'flow-packet{i}',nxt,{'opacity':1},{'opacity':0},0.15)
        # A concrete, changing output sits below the route, away from the node labels.
        results=[('Правка кода',0.65),('Отчёт тестов',3.95),('Результат сборки',7.05),('Разрешение на выпуск',11.03)]
        for i,(label,t) in enumerate(results):
            content=icon('artifact',47,494,20,p['artifact'],'none')+txt(84,504,'Результат шага',24,p['muted'])+txt(318,505,label,29,p['ink'],700)
            out+=f'<g id="flow-result{i}">{content}</g>'
            sc.reveal('flow-result'+str(i),t)
            if i+1<len(results):
                sc.tween('flow-result'+str(i),results[i+1][1]-0.28,{'opacity':1},{'opacity':0},0.21)
        return lead+diagram(out)
    if name=='context':
        for id_,t in [('ctx-agent',0.12),('ctx-r0',0.24),('ctx-r2',1.25),('ctx-r3',2.55),('ctx-r1',4.48),('ctx-label',7.1),('ctx-opt0',7.2),('ctx-opt1',7.95),('ctx-opt2',8.8),('ctx-output',10.7)]:
            sc.reveal(id_,t,not id_.startswith('ctx-opt'))
        return lead+diagram(context(k,p))
    if name=='ui':return lead+real_ui(k,p,sc)
    for id_,t in [('version',0.12),('run0',1.2),('run1',2.15),('try0',3.1),('try2',3.58),('rework',5.0),('try1',8.12),('result',9.4)]:
        sc.reveal('hist-'+id_,t, id_ not in ('rework','result'))
    return lead+diagram(history(k,p))

def build(k,p):
    dest=study/f'concept-{k}'/'composition'
    assets=dest/'assets'; scenes=dest/'scenes'
    for folder in [assets,scenes,dest.parent/'tokens']: folder.mkdir(exist_ok=True,parents=True)
    (dest.parent/'tokens'/'study.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n')
    for src in [ui_image,media/'guide.wav',repo/'node_modules/gsap/dist/gsap.min.js',*sorted((shared/'fonts').iterdir())]:
        shutil.copyfile(src,assets/src.name)
    files=repo/'node_modules/@fontsource/inter'
    for weight in [400,600,700]:
        for subset in ['latin','cyrillic']:
            filename=f'inter-{subset}-{weight}-normal.woff2'
            shutil.copyfile(files/'files'/filename,assets/filename)
    shutil.copyfile(files/'LICENSE',assets/'Inter-LICENSE.txt')
    fontcss=''
    for w in [400,600,700]:
        for subset,ur in [('latin','U+0000-024F,U+2000-206F,U+2190-21FF'),('cyrillic','U+0400-052F')]:
            fontcss+=f"@font-face{{font-family:Inter;src:url('inter-{subset}-{w}-normal.woff2');font-weight:{w};unicode-range:{ur}}}\n"
    fontcss+="@font-face{font-family:Folio;src:url('DejaVuSerif.ttf')}\n@font-face{font-family:Mono;src:url('DejaVuSansMono.ttf')}\n"
    variables=':root{'+''.join(f'--{token}:{val};' for token,val in p.items() if isinstance(val,str) and val.startswith('#'))+f'--title:{p["titleFace"]};--heading:{p["heading"]}px'+'}\n'
    (assets/'study.css').write_text(fontcss+variables+(shared/'style.css').read_text())
    layers=[]
    for spec in data['scenes']:
        name=spec['id'];sc=Scene(name,p)
        sc.write(scenes,body(k,p,sc))
        layers.append(f'<div id="{name}" class="clip frame" data-composition-id="{name}" data-composition-src="scenes/{name}.html" data-start="{spec["start"]}" data-duration="{spec["end"]-spec["start"]}" data-width="1920" data-height="1080" data-track-index="0" data-track-kind="graphics"></div>')
    for cue in data['cues']:
        layers.append(f'<div id="caption-{cue["id"]}" class="clip caption" data-start="{cue["start"]}" data-duration="{cue["end"]-cue["start"]:.2f}" data-track-index="1" data-track-kind="captions"><span>{escape(cue["text"])}</span></div>')
    (dest/'index.html').write_text(f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>{p['name']} · HGSDLC Academy</title><link rel="icon" href="data:,"><link rel="stylesheet" href="assets/study.css"><script src="assets/gsap.min.js"></script></head>
<body class="style-{k}"><main id="canvas" data-composition-id="reel-{k}" data-start="0" data-duration="{data["duration"]}" data-width="1920" data-height="1080" data-fps="30">
{chr(10).join(layers)}
<audio id="common-guide" src="assets/guide.wav" data-start="0" data-duration="{data["duration"]}" data-track-index="2"></audio>
</main><script>window.__timelines=window.__timelines||{{}};window.__timelines["reel-{k}"]=gsap.timeline({{paused:true}});</script></body></html>''')

for key in (sys.argv[1:] or directions):
    build(key,directions[key])
