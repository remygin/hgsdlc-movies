// Planes use a single original bitmap with crops in CSS capture coordinates.
gsap.config({force3D:true})
const rig=document.querySelector('#rig')
function plate(cls,x,y,w,h,str=''){
 const e=document.createElement('div')
 e.className=cls;e.innerHTML=str
 Object.assign(e.style,{left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px'})
 rig.appendChild(e);return e
}
function crop(x,y,sx,sy,w,h){
 let e=plate('slice',x,y,w,h)
 e.style.backgroundPosition=(-sx)+'px '+(-sy)+'px'
 return e
}
function title(s,x,y,size,color){
 const e=plate('tit',x,y,1800,size*1.1,s);e.style.fontSize=size+'px'
 if(color)e.style.color=color
 return e
}
const at=(el,t,d,v,ease='power3.inOut')=>tl.to(el,{...v,ease,duration:d},t)
const set=(el,v)=>gsap.set(el,v)
function lift(el,t,s=1,delay=0){
 set(el,{rotationX:48,rotationZ:-16,scale:s*.73,x:320,y:770,z:-200,opacity:0})
 at(el,t,.34,{opacity:1})
 at(el,t,1.14+delay,{x:0,y:0,rotationX:0,rotationZ:0,scale:s,z:0},'power4.out')
}
const editor=crop(960,540,0,0,1440,900)
const ai=()=>crop(960,540,558,197,307,106)
const engineer=()=>crop(960,540,558,448,307,106)
const flight={rotationX:41,rotationZ:-18,rotationY:4}
at('#table',0,16,{x:-290,y:132},'none')
if(scene==='hero'){
 set(editor,{...flight,scale:1.55,y:1220,z:-350,opacity:0})
 const personal=title('Вы + AI',950,392,218)
 set(personal,{rotationZ:-12,scale:1.65})
 at(personal,0,1.57,{rotationZ:-3,scale:1},'power4.out')
 const sheet=plate('pane green',950,681,955,176,'Правка кода <b>Готово</b>')
 lift(sheet,.38)
 at(personal,2.77,.87,{opacity:0,y:-557,rotationX:55})
 at(sheet,2.81,1.14,{...flight,x:-168,y:-293,z:-120})
 const ex=plate('pane',971,650,955,176,'Пример <b>В личном чате</b>')
 lift(ex,2.9)
 at(ex,3.98,1.23,{rotationX:31,rotationZ:-12,x:72,y:13})
 at([sheet,ex],5.26,1.27,{x:-1770,y:356,z:250,stagger:.09})
 at(editor,4.96,1.38,{scale:1.06,opacity:1,y:0,rotationX:12,rotationZ:-6,z:0})
 at(editor,6.37,1.26,{rotationX:0,rotationZ:0,y:343,scale:1.78,opacity:.13})
 const prep=ai(),human=engineer()
 set(prep,{opacity:0,y:-43,scale:1.78,x:-14})
 at(prep,7.06,.22,{opacity:1});at(prep,7.12,.86,{scale:2.79,y:-157})
 const mark=title('Общий процесс',960,133,78)
 set(mark,{opacity:0});at(mark,6.55,.65,{opacity:1})
 const item=plate('pane green',960,761,742,129,'Примеры <b>На проверку</b>')
 lift(item,7.52)
 at(mark,8.25,.4,{opacity:0});at(prep,8.74,1.22,{y:-862,scale:1.9,opacity:0,rotationX:31})
 at(editor,8.74,1.22,{y:-102})
 set(human,{opacity:0,y:447,scale:1.78,x:-14})
 at(human,8.83,.23,{opacity:1})
 at(human,8.83,1.23,{scale:2.78,y:-150})
 at(item,8.8,.53,{y:25,rotationZ:2});at(item,9.33,.75,{y:0,rotationZ:0})
 at([editor,mark,human],11.23,1.34,{y:-1440,rotationX:27,stagger:.066})
 at(item,11.38,.86,{rotationX:89,y:-241,opacity:0})
 const done=title('Принято',960,635,197),hero=title('Инженер проверил примеры',960,793,56)
 lift(done,11.99);lift(hero,12.19)
 const check=plate('pane green',960,348,268,268,'<svg viewBox="0 0 160 160"><path d="M12 82L58 128 148 28" stroke="white" fill="none" stroke-width="16"/></svg>')
 lift(check,11.88);at(check,13,3,{rotationZ:-8,y:-21},'sine.inOut')
}else if(scene==='context'){
 set(editor,{...flight,scale:1.22,y:90})
 at(editor,0,1.62,{scale:1,rotationX:0,rotationZ:0,rotationY:0,y:0})
 at(editor,1.64,1.1,{opacity:.12,z:-490,y:190})
 const node=ai()
 set(node,{opacity:0,x:-8,y:-200})
 at(node,1.58,.22,{opacity:1});at(node,1.63,1.1,{scale:2.47,x:0,y:-275})
 const tag=title('Пример настройки',960,939,42)
 lift(tag,1.9)
 const layers=[
   plate('pane',960,551,1110,147,'Задача <b>Двойная бронь</b>'),
   plate('pane',960,725,1110,147,'Инструкция <b>Составить примеры</b>'),
   plate('pane green',960,802,1110,147,'Ссылка на правило <b>С прошлого шага</b>'),
   plate('pane',960,898,1110,147,'Код <b>В рабочей копии</b>')]
 layers.forEach((v,i)=>lift(v,[1.86,2.54,4.22,8.21][i]))
 at(layers.slice(0,2),3.81,.94,{y:-93,stagger:.04})
 at(node,6.99,1.36,{rotationX:22,rotationZ:-6,x:-111,y:-363,scale:1.75})
 layers.forEach((v,i)=>at(v,i===3?9.35:7.02+i*.1,1.34,{rotationX:26,rotationZ:-5,x:i*61-92,y:[-178,-179,-70,18][i],scale:.89}))
 at(tag,7,.8,{opacity:0})
 at(node,10.48,.93,{y:-15,rotationX:78,rotationZ:0,x:0,opacity:0})
 layers.forEach((v,i)=>at(v,10.5+.045*i,.93,{y:535-[551,725,802,898][i],rotationZ:0,rotationX:87,x:0,opacity:0,scale:.82}))
 const result=plate('pane green',960,564,1260,239,'Примеры брони <b>Ожидаемый файл</b>')
 set(result,{rotationX:-89,opacity:0,y:-30})
 at(result,11.02,.97,{rotationX:0,y:0,opacity:1},'power3.out');let heading=title('Что подготовит агент?',960,303,103)
 lift(heading,11.77);at(result,13.07,2.93,{y:-17,rotationZ:-2})
}else{
 set(editor,{...flight,scale:1.28})
 at(editor,0,1.07,{scale:1,rotationX:0,rotationZ:0,rotationY:0})
 const v=crop(960,540,97,228,258,51)
 set(v,{x:-494,y:-197,opacity:0})
 at(v,1.1,.19,{opacity:1});at(v,1.22,1.19,{x:0,y:0,scale:4.24})
 at(editor,1.2,1.25,{z:-397,opacity:.26})
 const head=title('Опубликованная версия Flow',960,821,71)
 lift(head,1.8)
 at([v,head,editor],3.16,1.27,{x:1560,y:-770,rotationZ:-21,rotationX:48,stagger:.06})
 const cap=title('Flow 0.1   /   Учебный пример',960,139,52)
 lift(cap,3.53)
 const rail0=plate('pane green',947,372,1300,184,'Run 01 <b>Двойная бронь</b>')
 const rail1=plate('pane',947,698,1300,184,'Run 02 <b>Отмена встречи</b>')
 ;[rail0,rail1].forEach((el,i)=>{
   lift(el,3.48+.38*i)
   if(!i)at(el,5.25,1.42,{rotationX:19,rotationZ:-5,x:-46,scale:1.14})
   at(el,6.81,1.1,{rotationX:0,rotationZ:0,x:0,y:i?202:-75,scale:i?.77:1,opacity:i?.76:1})
 })
 const task=title('Подготовить примеры',953,482,78)
 set(task,{opacity:0,x:280});at(task,7.23,.7,{opacity:1,x:0},'power3.out')
 const a=plate('pane',952,657,1230,147,'Попытка 1 <b>На доработку</b>')
 set(a,{opacity:0,x:-1400,rotationY:40});at(a,7.69,.99,{opacity:1,x:0,rotationY:0},'power3.out')
 at(a,10.68,.82,{rotationX:-91,y:10,opacity:0})
 const b=plate('pane green',952,679,1220,147,'Попытка 2 <b>С 11:00 можно</b>')
 set(b,{rotationX:90,opacity:0});at(b,11.33,.79,{rotationX:0,opacity:1},'power3.out')
 at(b,12.6,3.4,{z:112,y:12},'sine.out')
}

// Initialize all start values once before HF can request an arbitrary first frame.
tl.totalTime(16,true).totalTime(0,true)
