"""Original, scale-independent diagram artwork for the four research reels."""
from html import escape
from pathlib import Path
import json

def rect(x,y,w,h,fill,stroke="none",r=0,sw=2,extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'

def line(coords,color,width=2,dash=""):
    pts=" ".join(f"{x},{y}" for x,y in coords)
    return f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="{dash or "none"}"/>'

def path(d,color,width=2,fill="none"):
    return f'<path d="{d}" stroke="{color}" stroke-width="{width}" fill="{fill}" stroke-linejoin="round" stroke-linecap="round"/>'

def circle(x,y,r,fill,stroke="none",sw=2):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'

def txt(x,y,s,size,col,weight=500,anchor="start",face="Inter"):
    return f'<text x="{x}" y="{y}" fill="{col}" font-size="{size}" font-family="{face}" font-weight="{weight}" text-anchor="{anchor}">{escape(s)}</text>'

def group(objects,id_="",**attrs):
    extra=" ".join(f'{k}="{v}"' for k,v in attrs.items())
    return f'<g id="{id_}" {extra}>{objects}</g>' if id_ else f'<g {extra}>{objects}</g>'

def icon(kind,x,y,r,color,bg):
    drawings={
        'task':'M-12 -14 H6 L13 -7 V15 H-12 Z M5 -14 V-6 H13 M-6 1 H6 M-6 7 H3',
        'ai':'M0 -17 L15 -8 V8 L0 17 L-15 8 V-8 Z M0 -8 L7 -4 V4 L0 8 L-7 4 V-4 Z',
        'command':'M-14 -12 H14 V12 H-14 Z M-9 -5 L-3 0 L-9 5 M1 5 H8',
        'external':'M-12 -3 H1 V12 H-12 Z M1 -13 H13 V-1 M13 -13 L-1 1',
        'human':'M0 -16 L16 0 L0 16 L-16 0 Z M-6 0 L-1 5 L7 -5',
        'artifact':'M-12 -13 H5 L12 -6 V14 H-12 Z M5 -13 V-6 H12 M-6 3 L-2 7 L6 -2'}
    return f'<g transform="translate({x} {y}) scale({r/20:.3f})">{path(drawings[kind],color,2.4,bg)}</g>'

def role(p,kind):
    return p.get(kind,p["muted"])

def poster(k,p):
    """The opening plate previews the visual syntax of the workflow."""
    ink,base,ac=p['ink'],p['bg'],p['active']
    if k=='a':
        out=''
        for i in range(13):
            out+=path(f'M{90+i*11} 485 C{80+i*11} 200 {500+i*9} 395 {525+i*9} 62',ac if i==7 else p['rule'],4 if i==7 else 1.8)
        return out+circle(375,278,44,base,ink,3)+icon('ai',375,278,34,ac,base)
    if k=='b':
        out=''
        for i in range(9):
            out+=f'<ellipse cx="355" cy="285" rx="{110+i*34}" ry="{35+i*17}" transform="rotate(-27 355 285)" fill="none" stroke="{ac if i==4 else p["rule"]}" stroke-width="{3 if i==4 else 1.2}"/>'
        return out+circle(355,285,61,base,ac,3)+icon('ai',355,285,44,ac,base)
    if k=='c':
        return (rect(110,90,178,178,'#cbd7fb',ink,25,4)+icon('ai',199,179,66,ink,'none')+
            circle(389,179,88,'#f3d09e',ink,4)+icon('human',389,179,54,ink,'none')+
            rect(205,282,260,134,'#c1d9ca',ink,20,4)+icon('command',335,350,55,ink,'none'))
    out=''
    for i in range(3,-1,-1):
        x,y=105+i*47,205-i*39
        out+=rect(x,y,350,200,p['panel'],p['rule'],10,3)+line([(x+20,y+48),(x+330,y+48)],p['rule'])
        for j in range(3):out+=circle(x+24+j*15,y+25,3,ac)
    return out+line([(163,315),(240,315),(240,355),(350,355)],ac,4)+icon('ai',205,314,26,ac,p['panel'])+icon('artifact',350,355,26,ac,p['panel'])

FLOW=json.loads(Path(__file__).with_name('workflow-nodes.json').read_text())
def flow(k,p):
    """A continuous route; each exposed point remains in its original place."""
    ink,bg,rule_,ac=p['ink'],p['panel'],p['rule'],p['active']
    xs=[round(120+i*1390/max(1,len(FLOW)-1),2) for i in range(len(FLOW))]
    ys=[node['height'][k] for node in FLOW]
    points=list(zip(xs,ys)); out=''
    if k=='a':
        for x,_ in points:out+=line([(x,98),(x,165)],rule_,1,'3 9')
    if k=='b':
        for offset in [-43,-21,24,46]:
            out+=line([(x,y+offset) for x,y in points],p['soft'],1)
    if k=='c':
        for i,(x,y) in enumerate(points):
            out+=rect(x-110,102,220,306,{'task':'#e8e5d8','ai':'#dce2f8','command':'#d3e6db','external':'#eaddee','human':'#f6dfbd','artifact':'#e3e5d4'}[FLOW[i]['role']],ink,22,3)
    for i,((x,y),(xx,yy)) in enumerate(zip(points,points[1:])):
        seg=[(x,y),(xx,yy)] if k!='d' else [(x,y),((x+xx)/2,y),((x+xx)/2,yy),(xx,yy)]
        out+=line(seg,p["muted"],3)
        out+=group(line(seg,ac,5),f'flow-edge{i}')
    for i,(node,(x,y)) in enumerate(zip(FLOW,points)):
        kind,title,action=node['role'],node['label'],node['action']
        col=role(p,kind)
        out+=circle(x,y,38 if k!='c' else 41,bg,col,3)
        out+=icon(kind,x,y,25,col,bg)
        focus=circle(x,y,50,'none',ac,6)
        if k=='c':
            focus+=rect(x-110,102,220,306,'none',ac,22,6)
        elif k=='b':
            focus+=circle(x,y,60,'none',ac,1.8)
        elif k=='a':
            focus+=line([(x-58,y+158),(x+58,y+158)],ac,5)
        elif k=='d':
            focus+=rect(x-57,y-57,114,114,'none',ac,13,3)
        out+=group(focus,f'flow-ring{i}')
        out+=txt(x,y+94,title,30,ink,700,'middle')+txt(x,y+134,action,25,p['muted'],400,'middle')
    for i,((x,y),(xx,yy)) in enumerate(zip(points,points[1:])):
        out+=group(circle(x,y,11,ac,bg,3),f'flow-packet{i}')
    return out,points

def card(x,y,w,h,title,small,p,fill=None,bar=None):
    out=rect(x,y,w,h,fill or p['panel'],p['rule'],p['radius'])
    if bar:out+=rect(x+1,y+11,5,h-22,bar,r=2)
    if small:
        out+=txt(x+20,y+34,small,24,p['muted'],500,face='Mono')
        out+=txt(x+20,y+h-15,title,31,p['ink'],700)
    else:out+=txt(x+22,y+h/2+10,title,28,p['ink'],600)
    return out

RESOURCES=['Задача','Репозиторий','Инструкции','Файл с правилом']
def context(k,p):
    ink,rule_,ac=p['ink'],p['rule'],p['active']
    if k=='a': xy=[(38,40+i*101) for i in range(4)]; w,h=370,76; agent=(690,193); dest=(1226,193)
    elif k=='b': xy=[(36,30+i*108) for i in range(4)]; w,h=337,75; agent=(700,179); dest=(1227,179)
    elif k=='c':xy=[(12+278*(i%2),63+144*(i//2)) for i in range(4)]; w,h=260,108; agent=(680,160); dest=(1230,160)
    else:xy=[(52,30+i*103) for i in range(4)]; w,h=355,73; agent=(655,168); dest=(1210,168)
    ax,ay=agent; dx,dy=dest
    out=''
    for i,((x,y),label) in enumerate(zip(xy,RESOURCES)):
        mid=y+h/2
        # The two-column kit joins below each row, keeping edges clear of labels.
        if k=='c':
            points=[(x+w/2,y+h),(x+w/2,y+h+10),(597,y+h+10),(597,ay+70),(ax,ay+70)]
        else: points=[(x+w,mid),(478,mid),(575,ay+70),(ax,ay+70)]
        surf=['#e6e2d4','#cfe1d5','#dce1f6','#efdbc1'][i] if k=='c' else p['panel']
        sz=26 if k=='c' else 29
        caption=txt(x+16,mid+10,label,sz,ink,650)
        if i in (1,3):
            detail='рабочая копия' if i==1 else 'от предыдущего шага'
            caption=txt(x+16,mid-4,label,sz,ink,650)+txt(x+16,mid+25,detail,22 if k=='c' else 24,p['muted'],500)
        out+=group(line(points,p["muted"],2.5)+rect(x,y,w,h,surf,rule_,p['radius'])+caption,f'ctx-r{i}')
    out+=group(rect(ax,ay,330,141,p['soft'],ac,p['radius'],3)+icon('ai',ax+47,ay+43,24,ac,'none')+
               txt(ax+25,ay+105,'Coding Agent',36,ink,700), 'ctx-agent')
    out+=group(line([(ax+330,ay+70),(dx,dy+70)],ac,3,'7 10')+card(dx,dy,362,141,'Примеры брони','Ожидаемый результат',p,bar=p['artifact']),'ctx-output')
    gx,gy=521,416
    out+=group(txt(gx,gy-20,'Доступно в настройках  ·  вызов проверяют по журналу попытки',26,p['muted'],600),'ctx-label')
    for i,(title,sub) in enumerate([('Skill','навык'),('Subagent','поручение'),('MCP','инструмент')]):
        x=gx+i*360
        out+=group(rect(x,gy,339,72,p['panel'],rule_,p['radius'],2,'stroke-dasharray="6 5"')+
                txt(x+18,gy+46,title,28,ink,700)+txt(x+321,gy+46,sub,24,p['muted'],500,'end'),'ctx-opt'+str(i))
    return out

def history(k,p):
    ink,bg,ac=p['ink'],p['panel'],p['active']
    out=''
    if k in ('a','d'):
        # Horizontal lineage with a stable task column and a stable attempt column.
        version=(22,195,264,94); runs=[(362,75),(362,340)]; attempts=[(906,72),(1242,72),(906,340)]
        out+=group(card(*version,'Flow · 0.1','Опубликована',p,bar=p['version']),'hist-version')
        for i,((x,y),lab) in enumerate(zip(runs,['Двойная бронь','Отмена встречи'])):
            z=card(x,y,368,93,lab,f'Run {i+1:02}',p,bar=p['run'])
            z+=line([(286,242),(319,242),(319,y+47),(x,y+47)],p['muted'],3)
            z+=txt(x,y+137,'Узел · Подготовить примеры',26,p['muted'],600)
            z+=line([(730,y+47),(906,y+47)],p['muted'],3)
            out+=group(z,f'hist-run{i}')
    else:
        # Parallel lanes preserve membership even when the second attempt enters.
        vx=575; out+=group(card(vx,0,442,90,'Flow · 0.1','Опубликована',p,bar=p['version']),'hist-version')
        runs=[(40,158),(870,158)]; attempts=[(64,310),(420,310),(906,310)]
        for i,((x,y),lab) in enumerate(zip(runs,['Двойная бронь','Отмена встречи'])):
            fill=(['#e1eadc','#e4e6f4'][i] if k=='c' else p['panel'])
            z=rect(x,y-38,735,402,fill,p['rule'],p['radius'],2)
            z+=line([(795,90),(795,103),(x+365,103),(x+365,y-38)],p['muted'],3)
            z+=txt(x+26,y+16,f'Run {i+1:02}',25,p['run'],700,face='Mono')
            z+=txt(x+26,y+70,lab,42,ink,700)+txt(x+26,y+112,'Узел · Подготовить примеры',26,p['muted'],500)
            out+=group(z,f'hist-run{i}')
    for i,(x,y) in enumerate(attempts):
        n=2 if i==1 else 1
        out+=group(card(x,y,304,92,f'Попытка {n}','Step Attempt',p,bar=p['attempt']),f'hist-try{i}')
    x,y=attempts[0]; xx,yy=attempts[1]
    out+=group((line([(x+152,y+94),(x+152,y+131),((x+xx)/2+77,y+131)],p['rework'],3)+line([((x+xx)/2+221,y+131),(xx+150,yy+131),(xx+150,yy+94)],p['rework'],3))+
               rect((x+xx)/2+77,y+109,144,42,p['bg'],p['rework'],21)+txt((x+xx)/2+149,y+138,'Rework →',24,p['rework'],700,'middle'),'hist-rework')
    # The result remains directly attached to the second attempt.
    x,y=attempts[1]
    resultY=y-48 if k in ('a','d') else y+153
    out+=group(rect(x,resultY,304,40,p['soft'],ac,7)+txt(x+152,resultY+28,'С 11:00 можно',26,ink,700,'middle')+
               line([(x+285,y if resultY<y else y+93),(x+285,resultY+40 if resultY<y else resultY)],ac,2),'hist-result')
    return out
