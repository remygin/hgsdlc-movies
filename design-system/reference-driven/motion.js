const c=document.querySelector('#studio').getContext('2d',{alpha:false})
const ui=document.querySelector('#proof'),models=Array.from({length:6},(_,i)=>document.querySelector('#m'+i))
const ink='#162342',blue='#304fee',milk='#faf8f3',sun='#ffdc47',mint='#bcf7d8',green='#006549',white='#ffffff',peach='#ff9666'
const {sin,cos,PI}=Math, clamp=u=>Math.max(0,Math.min(1,u)),mix=(a,b,u)=>a+(b-a)*u
let t=0
function go(at,d=.5,e='power2.inOut'){return gsap.parseEase(e)(clamp((t-at)/d))}
const pop=(at,d=.5)=>go(at,d,'back.out(1.38)')
function at(x,y,s,r,fn,sy=s){
 if(Math.abs(s)<.0001||Math.abs(sy)<.0001)return
 c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy);fn();c.restore()
}
function rect(x,y,w,h,r,col){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill()}
function bg(col){rect(0,0,1920,1080,0,col)}
function disc(x,y,r,col){if(r>0){c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=col;c.fill()}}
function word(label,x,y,n,color=ink,weight=600,align='center',space=-.065){
 c.fillStyle=color;c.font=weight+' '+n+'px Inter';c.textAlign=align;c.textBaseline='middle'
 c.letterSpacing=n*space+'px';c.fillText(label,x,y+3)
}
function shadow(x,y,w,h,a=.21){
 at(x,y,w,0,()=>{
  const g=c.createRadialGradient(0,0,.03,0,0,1)
  g.addColorStop(0,'rgba(24,22,57,'+a+')');g.addColorStop(1,'rgba(24,22,57,0)')
  rect(-1,-1,2,2,0,g)
 },h)
}
function prop(id,x,y,w,r=0,mirror=1){
 const img=models[id]
 if(img.naturalWidth)at(x,y,mirror*w,r,()=>c.drawImage(img,-.5,-.5,1,1),w)
}
function desk(id,x,y,w){
 shadow(x,y+w*.35,w*.51,w*.153,.167)
 shadow(x,y+w*.372,w*.314,w*.09,.128)
 prop(id,x,y,w)
}
// A repeating three-hole punch identifies the same example at every scale.
function leaf(x,y,s,r,turn=1){
 at(x,y,s*turn,r,()=>{
  rect(-301,-212,602,435,39,'#e7a321');rect(-301,-218,602,433,39,sun)
  for(let i=0;i<3;i++)disc(-235+i*44,-166,10,'#ca9328')
  word('Начало брони',-238,-80,47,ink,600,'left',-.047)
  word('11:00',-245,68,180,ink,600,'left',-.09)
  rect(206,-181,48,48,15,ink)
  rect(215,-163,30,17,5,sun)
 },s)
}
function chat(x,y,w,h,col,side=1){
 rect(x-w/2,y-h/2,w,h,h*.49,col)
 c.beginPath();c.moveTo(x+side*w*.24,y+h*.34);c.quadraticCurveTo(x+side*w*.31,y+h*.56,x+side*w*.405,y+h*.6)
 c.quadraticCurveTo(x+side*w*.36,y+h*.44,x+side*w*.38,y+h*.29);c.fillStyle=col;c.fill()
}
function typing(x,y,s,r,col){
 at(x,y,s,r,()=>{
  chat(0,0,201,109,col)
  for(let i=-1;i<=1;i++)disc(i*35,-6*Math.sin(10*t-i),11,white)
 })
}
function check(x,y,s){
 at(x,y,s,0,()=>{
  disc(0,0,42,'#14ad73');c.strokeStyle=white;c.lineWidth=8;c.lineJoin=c.lineCap='round'
  c.beginPath();c.moveTo(-17,0);c.lineTo(-4,12);c.lineTo(18,-12);c.stroke()
 })
}
function studio(){
 bg(milk)
 const p=go(2.26,.87),zoom=go(0,2.38,'sine.inOut'),back=go(2.21,.43)
 const X=1363+28*zoom,Y=545-12*zoom
 const d=mix(832+36*zoom,445,p)
 desk(0,mix(X,1486,p),mix(Y,287,p),d)
 at(476-118*back,516,1-back,0,()=>{
  word('Вы',-148,0,193)
  at(66,0,pop(.26,.39),-.8*(1-go(.28,.39)),()=>{rect(-51,-12,102,24,10,blue);rect(-12,-51,24,102,10,blue)})
  at(238,56*(1-pop(.5,.4)),pop(.5,.4),0,()=>word('AI',0,0,184,blue))
 })
 prop(3,mix(978,1277,p),mix(296,178,p)+13*sin(t*4)+340*(1-pop(.44,.55)),(207-89*p)*pop(.44,.55),-.16+.065*sin(3*t))
 at(mix(748,1328,p),mix(770,472,p),pop(1.38,.43)*(1-.52*p),-.066,()=>{
  chat(0,0,530,134,'#caf7d9');check(-191,0,.91);word('Правка готова',49,0,51,green,600,'center',-.052)
 })
 desk(1,370-684*(1-p),433,575)
 desk(2,1186,811+644*(1-p),476)
 prop(3,595,282+8*sin(4*t),137*pop(2.91),.22,-1)
 prop(3,1384,716+9*cos(t*4),119*pop(3.24),.26,-1)
 typing(241,133,1.05*pop(2.78),-.085,green)
 typing(1582,824,.93*pop(3.25),.11,'#eb7039')
 const q=go(4.14,.42)
 at(915,490+102*(1-pop(2.94)),pop(2.94)*(1-q),0,()=>{
  word('У каждого',0,-57,101)
  word('свой чат',0,50,101,blue)
 })
 const swell=go(4.55,.455,'power3.in')
 at(mix(725,960,swell),mix(596,540,swell),pop(4.18,.39)+14*swell,.09*(1-swell),()=>{
  chat(0,0,322,166,blue,-1)
  for(let i=-1;i<=1;i++)disc(i*53,-8*sin(11*t-i),17*(1-go(4.54,.21)),white)
 })
}
function question(){
 bg(blue)
 const split=go(5.6,.32),p=go(5.83,.41),turn=cos(PI*go(6.16,.47)),f=go(8.03,.78)
 const x=mix(960,533,p),y=532+18*sin(3*t)*p
 at(x,y-835*f,pop(4.873,.457),0,()=>{
  word('Где',-376*(1-p),-10-103*split,181-34*p,white)
  word('пример?',197*(1-p),-10+89*split,181-34*p,sun)
 })
 const xx=mix(2260-855*pop(5.996,.31),960,f),yy=548+18*cos(t*3)-134*sin(f*PI)
 if(turn>=0){
  at(xx,yy,turn,.105,()=>{
   chat(0,0,546,266,white)
   for(let i=-1;i<=1;i++)disc(i*92,6*sin(i+9*t),27,blue)
  },1)
 }else{
  shadow(xx,882,371,60,.278)
  if(!f)leaf(xx,yy,1.17-.43*f,-.122+.036*cos(t*3.1)+f*.27,-turn)
 }
 if(f){
  disc(960,1460,1670*f,mint)
  folder(xx,yy,f)
 }
}
function folder(x,y,f){
 const yy=mix(1589,687,f),p=go(9.56,.6),open=go(10.38,.8)
 at(960,yy,1-.54*open,-.078+.078*open,()=>{
  shadow(3,298,446,87)
  rect(-357,-235,714,476,57,'#1d32a9')
  rect(-357,-287,312,166,52,'#1d32a9')
  for(let i=0;i<2;i++)rect(-309+i*11,-202-23*i,612,419,29,i?'#e7eeff':'#b7bfff')
 })
 const flight=go(10.47,.93,'power2.inOut')
 if(t>=10.47)disc(960,487,1201*go(10.62,.68),milk)
 leaf(mix(x+7*p,321,flight),mix(y-153*f+270*p-347*open,303+16*sin(t*3),flight)-104*sin(PI*flight),
      mix(1.17-.43*f,.58,flight),mix(-.14+.28*f-.23*p,-.23+.038*sin(4*t),flight)-.2*sin(PI*flight))
 at(960,yy+673*open,1-.54*open,-.078+.078*open,()=>{
  rect(-359,-96,718,376,51,'#223ab6')
  rect(-359,-112,718,380,51,blue)
  word('Задача',0,75,97,white)
 })
}
function gather(){
 bg(mint)

 folder(960,548+18*cos(t*3),1)
 at(960,110,pop(8.81,.39)*(1-go(10.06,.4)),0,()=>word('Как передать пример?',0,0,92,ink))

}
// A looping cable links the four physical objects before the interface takes over.
function process(){
 bg(milk)
 const f=go(13.59,.72),rise=go(15.91,.73),leave=go(15.87,.44)
 const X=[mix(321,289,f),mix(399,755,f),mix(1505,1195,go(13.82,.385)),mix(1611,1661,go(13.55,.29))-25*go(14.1,.29)]
 const Y=[mix(303,587,f),mix(868,587,f),mix(210,587,go(13.6,.59)),mix(780,587,go(14.01,.36))]
 const order=[2,1,3,0],ids=[-1,4,3,5],labels=['Задача','Инструмент','Агент','Инженер']
 at(960,642-450*go(13.67,.315),go(11.91,.51)*(1-leave),0,()=>word('Общий процесс',0,0,75+26*f,green))
 if(t>14.09){
  c.save();c.lineWidth=20;c.lineCap='round';c.strokeStyle='#36c996'
  c.beginPath();c.moveTo(X[0],Y[0])
  for(let i=0;i<3;i++){
   let x=X[i],y=Y[i],sign=i===1?-1:1
   c.bezierCurveTo(x+218,y+232*sign,X[i+1]-208,Y[i+1]+232*sign,X[i+1],Y[i+1])
  }
  c.setLineDash([4000,4000]);c.lineDashOffset=4000-1970*go(14.09,1.19,'power1.inOut')*(1-leave)
  c.stroke();c.restore()
 }
 for(let i of order){
  const step=order.indexOf(i),appear=i===0?1:pop(11.4+step*.185,.63)
  const b=pop(14.08+i*.237,.41),pass=sin(PI*go(14.14+i*.279,.43))
  let x=X[i]+(X[i]-960)*.73*(1-appear),y=Y[i]+(Y[i]-540)*(1-appear)+sin(t*3+i*4)*16-62*pass
  const factor=appear*(1+.18*pass)*(1-leave)
  shadow(x,y+167,205*factor,41*factor,.169)
  if(i===0)leaf(mix(x,960,rise),mix(y,540,rise)-174*sin(rise*PI),mix(.58*appear,1.14,rise),(-.23+.14*f+.038*sin(4*t))*(1-rise))
  else if(i===3)at(x,y,factor,.098*(1-f),()=>{
   disc(0,0,160,'#ffd9c6')
   c.clip();prop(5,0,17,389,0,-1)
  })
  else prop(ids[i],x,y,(i===1?334:360)*factor,(.23-.43*(i===1))*(1-f)+.046*sin(3*t+i))
  at(X[i],862,b*(1-leave),0,()=>word(labels[i],0,0,53,ink,600))
 }

}
function editor(){
 bg(milk)
 const entry=go(16.64,.76),zoom=go(19.03,1.01,'power3.inOut'),human=go(21.57,.52)
 const w=mix(686,1512,entry)-430*zoom,h=mix(491,945,entry)+18*zoom
 const x=960+300*zoom,y=540
 const scale=mix(w/1440,2.07,zoom)
 const cx=mix(720,690,zoom),cy=mix(450,375,zoom)
 disc(963,571,1250*entry,mint)
 shadow(x,y+h*.46,w*.632,117,.28)
 if(t<17.15)leaf(960,540,1.14,0)
 const reveal=go(16.64,.42)
 c.save()
 c.beginPath();c.roundRect(x-w/2-10,y-h/2-10,(w+20)*reveal,h+20,36);c.clip()
 rect(x-w/2-9,y-h/2-9,w+18,h+18,36,white)
 rect(x-w/2,y-h/2,w,h,29,'#ebf2f5');c.clip()
 if(ui.naturalWidth)c.drawImage(ui,x-cx*scale,y-cy*scale,1440*scale,900*scale)
 c.restore()
 // Editorial spotlight anchored in source CSS coordinates. No simulated product state.
 const focus=go(19.87,.35)*(1-go(23.62,.38))
 if(focus){
  const u=x+(558-cx)*scale,v=y+(197+251*human-cy)*scale
  c.save()
  c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,29);c.clip()
  c.beginPath();c.rect(x-w/2,y-h/2,w,h)
  c.roundRect(u-19,v-19,307*scale+38,106*scale+38,28)
  c.fillStyle='rgba(20,36,64,'+.115*focus+')';c.fill('evenodd')
  c.lineWidth=7;c.strokeStyle='rgba(48,79,238,'+.94*focus+')'
  c.beginPath();c.roundRect(u-19,v-19,307*scale+38,106*scale+38,28);c.stroke()
  c.restore()
 }
 const show=go(19.29,.62)
 at(352,535,show,0,()=>{
  shadow(0,62,151,29,.12)
  if(human<.5)prop(3,0,-124+6*sin(4*t),351*(1-2*human),-.057)
  else at(0,-124,2*human-1,0,()=>{
   disc(0,0,159,'#ffd6ad');c.clip();prop(5,0,32,418)
  })
  const a=human<.5?1-human*2:human*2-1
  at(0,0,a,0,()=>{
   word(human<.5?'Агент':'Инженер',0,178,95)
   word(human<.5?'готовит':'проверяет',0,281,94,green)
  })
 })
}
function draw(time){
 t=time;c.imageSmoothingQuality='high'
 if(t<4.95)studio()
 else if(t<8.81)question()
 else if(t<11.4)gather()
 else if(t<16.64)process()
 else editor()
}
const clock={get seconds(){return t},set seconds(x){draw(x)}}
tl.to(clock,{seconds:24,duration:24,ease:'none'},0)
tl.fromTo('.hf-bottom-up-letters-char',{opacity:0,yPercent:105,y:0,rotation:7},{opacity:1,yPercent:0,y:0,rotation:0,duration:.54,ease:'back.out(1.23)',stagger:.042},11.23)
tl.to('#brand',{y:-190,opacity:0,scale:.66,duration:.36,ease:'power2.in'},13.32)
draw(0)
window.ready=Promise.all([ui,...models].map(i=>i.decode()).concat([400,600,900].map(w=>document.fonts.load(w+' 90px Inter','Файл AI')))).then(()=>draw(t))
