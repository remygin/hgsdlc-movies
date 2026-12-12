// All paths are functions of (time, strand, sample). No history buffers on seek.
const c=document.querySelector('#field').getContext('2d',{alpha:false})
const ui=document.querySelector('#editor'), W=1920,H=1080,pi=Math.PI,{sin,cos,pow}=Math
const white='#f6f7ff',ink='#050610',lime='#dcff62',ice='#a4d5ff',lilac='#bfb5ff'
const clamp=x=>Math.min(1,Math.max(0,x)),mix=(a,b,f)=>a+(b-a)*f
const smooth=x=>x*x*(3-2*x),ease=x=>x<.5?8*x**4:1-8*(1-x)**4
let t=0
const u=(a,b)=>clamp((t-a)/(b-a)),p=(a,b)=>smooth(u(a,b)),s=(a,b)=>ease(u(a,b))
function group(x,y,k,alpha,fn,theta=0){
 if(alpha<=0||k<=0)return
 c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(theta);c.scale(k,k);fn();c.restore()
}
function label(txt,x,y,sz,color=white,w=600,anchor='center',space=-.048){
 c.font=w+' '+sz+'px Inter';c.letterSpacing=sz*space+'px';c.textAlign=anchor;c.textBaseline='middle'
 c.fillStyle=color;c.fillText(txt,x,y)
}
function rise(txt,x,y,sz,start,color=white,weight=600,align='center',len=.56){
 const a=1-(1-u(start,start+len))**4
 if(!a)return
 c.save();c.beginPath();c.rect(0,y-sz*.68,W,sz*1.35);c.clip()
 label(txt,x,y+sz*1.28*(1-a),sz,color,weight,align);c.restore()
}
function flare(x,y,r,col,a){
 group(x,y,1,a,()=>{let g=c.createRadialGradient(0,0,0,0,0,r)
 g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)})
}
function dot(x,y,r,color=lime){
 c.beginPath();c.arc(x,y,r,0,pi*2);c.fillStyle=color;c.fill()
}
function field(light=0){
 c.fillStyle=ink;c.fillRect(0,0,W,H)
 flare(1250+200*cos(.4*t),430,1120,'#262472',.36+light*.4)
 flare(320,800+170*sin(.39*t),800,'#143478',.23)
}
// A family of twisted ribbons projected from three tilted annuli. Unroll the same
// strands onto one axis, keeping a different sinusoidal phase for each station.
function fiber(id,cx,cy,r,angle,twist,open=0,opacity=1,axis=685,amp=1){
 if(opacity<=0)return
 const n=r<150&&open===0?19:46,steps=n<20?76:152
 const A=angle+.18*sin(t*.8+id),B=.65*sin(t*.62+id)+.26,ca=cos(A),sa=sin(A),cb=cos(B),sb=sin(B)
 const hue=[201,245,168][id]
 c.save();c.globalCompositeOperation='lighter'
 for(let i=0;i<n;i++){
   let f=i/(n-1),v=f*2-1
   const color=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r)
   color.addColorStop(0,'hsl('+hue+',100%,68%)')
   color.addColorStop(.42,'hsl('+(hue+27)+',96%,53%)')
   color.addColorStop(.76,'hsl('+(hue-7)+',100%,76%)')
   color.addColorStop(1,'hsl('+(hue+34)+',100%,58%)')
   c.lineWidth=(i%9===0?2.45:1.26)*Math.min(1,r/170+open)
   c.globalAlpha=opacity*(.36+.36*pow(cos(f*pi),4))*(1-open*.38)
   c.strokeStyle=color;c.beginPath()
   for(let j=0;j<=steps;j++){
     let h=j/steps,q=h*2*pi+id*1.46,phase=q*twist-1.06*t+.41*id
     const rad=r*(.86+.25*v*cos(phase)+.118*sin(q*3+t*.84))
     const X=rad*cos(q),Y=rad*sin(q),Z=r*(.35*v*sin(phase)+.26*cos(2*q+t*.74))
     const z=Y*sb+Z*cb,k=1/(1+z*.00055),b=Y*cb-Z*sb
     let x=cx+k*(X*ca-b*sa),y=cy+k*(X*sa+b*ca)
     if(open){
       const wave=h*8.6-t*1.56,delta=id*.58
       x=mix(x,h*2380-230,open)
       y=mix(y,axis+amp*(138*sin(wave+v*.78+delta)+77*cos(h*12+t*.9+v*.66)+v*54+36*(id-1)),open)
     }
     if(j===0)c.moveTo(x,y);else c.lineTo(x,y)
   }
   c.stroke()
 }
 c.restore()
}
function opening(){
 field()
 const zoom=s(.72,3.35),pull=s(3.5,4.92),focus=s(7.06,7.92),tilt=p(12.8,14.87)
 const radius=mix(326,183,zoom),space=mix(1610,559,zoom)
 const separation=pull*(1-focus),lane=mix(514,697,separation)-69*focus-48*(1-zoom)
 if(separation>.001){
   for(let i=0;i<8;i++){
     let far=i%2===0
     let x=mix(960+(i-3.5)*571,960+(i-3.5)*295,separation)
     let y=mix(-320,far?64:146,separation)+46*sin(t*.87+i)
     fiber(i%3,x,y,far?102:76,i*.86,2,separation*0,.55*separation)
   }
   group(0,0,1,separation*(1-p(6.76,7.26)),()=>{
     rise('Как работать с агентами',960,317,98,3.9)
     rise('всей командой?',960,435,118,4.52,lime)
   })
 }
 group(0,0,1,1-p(1.16,1.81),()=>{
   label('AI-сессия',960,907,64)
 })
 group(0,0,1,1-p(3.55,3.98),()=>rise('Отдельные AI-сессии',960,162,82,2.22))
 for(let i=0;i<3;i++){
   const on=p(7.52+i*.86,7.94+i*.86)
   const emphasis=on*(1-p(8.35+i*.86,8.86+i*.86))
   const x=960+(i-1)*space*(1-.22*separation)
   const y=lane+sin(t*1.12+i*2.7)*17
   const r=radius*(1-.32*separation+.055*emphasis-.16*tilt)
   const align=s(14.02+.1*i,15.65+.1*i)
   fiber(i,x,y,r,[.21,-.54,.9][i],i===1?2:3,align,1,790,.82)
   group(x,y,r/200,1-p(13.99,14.76),()=>{
     flare(0,0,142,ink,.96)
     const txt=['.md','</>','✓'][i]
     label(txt,0,0,62,[ice,white,lime][i],600)
   })
   group(x,y+radius+70-43*separation,1,(1-focus)*(i===1?p(2.08,2.54):p(2.5,2.82)),()=>{
     label(['Требование','Код','Тесты'][i],0,0,44)
     label(['spec.md','src/main.ts','test.run'][i],0,52,27,[ice,lilac,lime][i],400,'center',0)
   })
   group(0,0,1,focus*(1-p(13.98,14.65)),()=>{
     rise(['Анализ','Разработка','Тестирование'][i],x,151,63,7.54+i*.86,[ice,lilac,lime][i])
     rise(['Уточнить условия','Изменить код','Проверить поведение'][i],x,737,39,10.96+i*.12)
     rise(['Редактор','Репозиторий','Терминал'][i],x,801,33,11.86+i*.12,'#bec2da',400)
     rise(['spec.md','main.ts','report.txt'][i],x,899,45,12.95+i*.12,[ice,lilac,lime][i])
   })
 }
 if(t>16.5){
   const f=p(16.5,18.48),xx=mix(-80,340,f)
   flare(xx,790,95,lime,.55);dot(xx,790,26)
 }
 group(0,0,1,1-p(18.08,18.48),()=>{
   const title='HGSDLC'
   for(let i=0;i<6;i++)rise(title[i],960+(i-2.5)*160,262,212,14.66+i*.073,white,600,'center',.77)
   rise('Единый сценарий',960,426,61,16.33,lime)
 })
}
function page(x,y,w,h,ang,color,a,content){
 group(x,y,1,a,()=>{
   c.beginPath();c.roundRect(-w/2,-h/2,w,h,Math.min(w,h)*.053);c.fillStyle=color;c.fill()
   if(content)content()
 },ang)
}
function handoff(){
 field(.3)
 const move=s(18.48,19.9),pass=s(20.3,21.88),fan=p(18.46,19.41)*(1-p(19.76,20.79))
 const x=340+620*move+340*pass,y=790-249*move-60*sin(move*pi)
 for(let i=0;i<3;i++)fiber(i,960,540,200,0,2,1,1-.6*move,790-240*move,.82-.58*move)
 group(0,0,1,1-p(21.49,21.88),()=>{
   rise('Пример Flow',960,154,40,18.48,lilac)
   rise('Агент',364,222,83,18.89)
   rise('готовит',364,318,57,19.09,ice)
   rise('Инженер',1510,222,78,20.23)
   rise('проверяет',1510,318,54,20.43,lime)
   rise('Спецификация',960,888,78,19.46)
 })
 group(x,y,.23+.77*move-.23*pass,1,()=>{
   for(let i=9;i>=1;i--){
     const f=i/9
     page(-f*(30+165*fan),f*(18-50*fan),310,393,-f*.48*fan,
          'hsl('+(244-48*f)+',96%,'+(62+26*f)+'%)',.8)
   }
   page(0,0,310,393,0,lime,1,()=>{
     label('spec.md',-119,-122,48,ink,600,'left')
     for(let i=0;i<7;i++){
       c.fillStyle=ink;c.fillRect(-117,-45+27*i,[204,166,224,112,0,195,124][i]*p(18.75+i*.095,19.48+i*.095),9)
     }
   })
 },-.34*(1-move)+.075*pass)
}
function reveal(){
 const cut=s(21.51,22.24),zoom=s(22.36,23.58)
 if(cut<1)handoff()
 const r=mix(0,1470,cut)
 c.save();c.beginPath();c.arc(1300,541,r,0,pi*2);c.clip()
 c.fillStyle='#eff3f5';c.fillRect(0,0,W,H)
 const k=mix(1.2,2.37,zoom),cx=mix(720,684,zoom),cy=mix(450,375,zoom)
 c.translate(960,540);c.scale(k,k)
 c.drawImage(ui,-cx,-cy,1440,900)
 c.restore()
}
function ending(){
 const turn=s(28.18,29.03),arrive=s(25.28,26.06)
 field(.24)
 for(let i=0;i<3;i++)fiber(i,960,540,200,0,2,1,.96,780-282*turn,.36+.17*sin(turn*pi))
 group(0,-227*turn,1,1,()=>{
   rise('Команда',960,382,147,25.61,lime)
   rise('управляет инженерным процессом.',960,544,76,26.22)
 })
 rise('HGSDLC',960,714,147,28.59,ice)
 rise('управляет его исполнением.',960,870,76,29.81)
 const xx=2200*u(29.48,31.89)-130
 if(turn>.9){
   const h=(xx+230)/2380
   const yy=498+.36*(138*sin(h*8.6-t*1.56+.58)+77*cos(h*12+t*.9))
   flare(xx,yy,152,lime,.55);dot(xx,yy,17)
 }
 if(arrive<1){
   c.save();c.beginPath();c.rect(0,0,W,H*(1-arrive));c.clip();reveal();c.restore()
 }
}
function draw(second){
 t=second;c.imageSmoothingQuality='high'
 if(t<18.48)opening()
 else if(t<21.51)handoff()
 else if(t<25.28)reveal()
 else ending()
}
const clock={get time(){return t},set time(v){draw(v)}}
for(const [id,at] of Object.entries({sessions:0,scale:3.8,orchestration:14.6,workflow:18.9,editor:21.96,message:25.84}))tl.addLabel(id,at)
tl.to(clock,{time:duration,duration,ease:'none'},0)
draw(0)
window.ready=Promise.all([ui.decode(),...[400,600,800].map(w=>document.fonts.load(w+' 90px Inter','Тест AI'))]).then(()=>draw(t))
