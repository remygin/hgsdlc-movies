function buildScene(duration,tl){
// All paths are functions of (time, strand, sample). No history buffers on seek.
const c=document.querySelector('#field').getContext('2d',{alpha:false})
const ui=document.querySelector('#editor'), W=1920,H=1080,pi=Math.PI,{sin,cos,pow}=Math
const white='#f8feff',ink='#000e11',lime='#70ff48',ice='#44eaff',lilac='#47ffd0'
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
// View-space particle field. Matched colours come from the user's eight-second reference.
const blue='#00caff',green='#59ff38',aqua='#00ffe1'
function ramp(x1,x2,reverse=false){
 const g=c.createLinearGradient(x1,0,x2,0)
 const colors=reverse?['#8aff36','#21ff91','#00e9ff']:['#00a8ff','#00f4ff','#42ff89','#76ff2d']
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
}
function spark(x,y,r,hue,a=1){
 c.save();c.globalAlpha*=a;c.globalCompositeOperation='lighter'
 flare(x,y,r,hue,.16);flare(x,y,r*.54,hue,.34);flare(x,y,r*.22,hue,.9)
 group(x,y,1,.86,()=>{c.scale(1,.08);flare(0,0,r*.78,hue,.88)})
 dot(x,y,Math.max(1,r*.039),'#fcffff');c.restore()
}
const hash=i=>{const n=sin(i*132.731+667.91)*17351;return n-Math.floor(n)}
function field(light=0){
 c.fillStyle=ink;c.fillRect(0,0,W,H)
 flare(290+100*sin(t*.4),495,895,'#004254',.32+light*.32)
 flare(1610+82*cos(t*.62),540,840,'#005030',.26+light*.38)
 const grad=ramp(0,1920)
 c.save();c.globalCompositeOperation='lighter';c.strokeStyle=grad
 // A bent perspective grid, progressively compressed towards the horizon.
 let prev=[]
 for(let j=0;j<=10;j++){
   const k=1/(1+.24*j),curr=[]
   c.beginPath()
   for(let i=-22;i<=22;i++){
     const x=960+(i+sin(t*.19))*232*k,y=887+233*k+42*sin(x*.0056+t*.67+j*.19)+29*cos(x*.003-t*.4+j*.48)
     curr.push([x,y])
     if(i>-22)c.lineTo(x,y);else c.moveTo(x,y)
     if(j){c.lineTo(...prev[i+22]);c.moveTo(x,y)}
     if(x>0&&x<W&&y<H&&hash(i+43*j)>.45){
       const color=x<820?blue:x>1130?green:aqua
       const b=.55+.45*cos(t*1.72+i+j)
       c.globalAlpha=k*(.64+.31*b);c.fillStyle=color;c.fillRect(x-3*k,y-3*k,6*k,6*k)
       if(hash(i+43*j)>.83){flare(x,y,k*(27+47*b),color,.8);flare(x,y,15*k,'#afffff',.87)}
     }
   }
   c.globalAlpha=k*.48;c.lineWidth=2.2*k;c.stroke();prev=curr
 }
 for(let side=0;side<2;side++){
   const points=[];c.lineWidth=1.1
   for(let j=0;j<25;j++){
     const x=side*1320+hash(j+61*side)*600+20*sin(t*.47+j)
     const y=hash(j*14.1+side)*211-60+18*sin(t*.56+j*.5)
     const color=side?green:blue
     points.forEach(([a,b])=>{
       const d=Math.hypot(a-x,b-y)
       if(d<181){c.globalAlpha=(1-d/181)*.38;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
     })
     c.globalAlpha=.52+.35*sin(t*.6+j);dot(x,y,1+hash(j*17)*2.6,color)
     if(j%6===0)flare(x,y,21,color,.68)
     points.push([x,y])
   }
 }
 c.restore()
}
// Draw a refracting band. Soft light beneath many fine trajectories, with
// a pair of white specular lines and advected sparks on the outer edge.
function band(at,paint,opacity,scale=1,count=38){
 if(opacity<.003)return
 c.save();c.globalCompositeOperation='lighter';c.strokeStyle=paint;c.lineJoin='round'
 const n=count<20?66:168,alpha=c.globalAlpha*opacity
 function path(v,width,strength){
   c.lineWidth=width*scale;c.globalAlpha=alpha*strength;c.beginPath()
   for(let j=0;j<=n;j++){
     const [x,y]=at(j/n,v)
     if(j)c.lineTo(x,y);else c.moveTo(x,y)
   }
   c.stroke()
 }
 for(let j=1;j<=7;j++)path(0,j*15,.016+(8-j)*.003)
 for(let i=0;i<count;i++){
   const f=i/(count-1),v=2*f-1
   path(v,1.3+1.4*(1-v*v),.07+.22*(1-Math.abs(v))**2+.18*(i%9===0))
 }
 path(-.25,4,.34);path(.19,2,.56);path(.98,1.25,.47)
 if(count>20){
   c.strokeStyle='#edffff'
   path(.14,1.62,.49);path(-.83,1.15,.22)
   c.strokeStyle=paint
 }
 c.globalAlpha=alpha
 if(count>=20){
   for(let i=0;i<165;i++){
     const h=(hash(i)*.99+t*.085)%1,[x,y]=at(h,(hash(i+1)>.46?1:-1)*(.78+hash(i+3)*.84))
     const size=hash(i+4)*2.9*scale
     c.globalAlpha=alpha*(.55+.41*cos(2*t+i));c.fillStyle=paint;c.fillRect(x,y,size,size)
   }
 }
 c.restore()
}
function orbit(i,x,y,r,squeeze=1,opacity=1){
 const phase=t*1.22+i*1.8,hue=[blue,aqua,green][i]
 const at=(f,v)=>{
   const q=2*pi*f,theta=phase+q*2
   const rr=r*(.91+.064*cos(q*3-.64*t+i)+.144*v*cos(theta))
   const z=.31*r*sin(theta)*v+.2*r*cos(q+phase)
   const k=1/(1+.00052*z)
   return [x+rr*cos(q)*k*squeeze,y+(rr*sin(q)*.87+z*.44)*k]
 }
 flare(x,y,r*1.48,hue,.1*opacity)
 band(at,hue,opacity,Math.max(.26,r/220),r<110?14:38)
 if(r>110){
   const [sx,sy]=at((.14*t+i/3)%1,0);spark(sx,sy,r*.58,hue,opacity)
 }
}
// Both branches of the lemniscate are parameterized by the angle around its
// horizontal axis. At the crossing, a smooth opening makes room for the name.
function infinity(open,alpha=1,flat=0){
 if(alpha<=0)return
 const paint=ramp(110,1810)
 const at=(h,v)=>{
   const q=2*pi*h,x=cos(q),y=sin(q),a=q*3+t*1.47
   const arm=Math.sqrt(x*x+.001)
   const spread=mix(Math.abs(x)*555,167+354*arm,open)
   const dx=v*(44*cos(a)+12*sin(q*2+t))
   const dy=v*(54*sin(a)+16*cos(q*2-t*.5))
   const k=1/(1+.036*sin(q*2+t*.9)*v)
   const px=960+(806*x+dx)*k,py=540+y*spread+dy*(.4+.6*arm)+9*sin(t*1.36+2*q)
   return [mix(px,960+1110*x,flat),mix(py,552+81*sin(5*x+t*2)+v*28*cos(6*x+t),flat)]
 }
 group(0,0,1,alpha,()=>{
   band(at,paint,.91,1.26,66)
   // Secondary caustic follows the lobes with offset phase.
   band((h,v)=>{
     const [x,y]=at(h,.5*v+.4)
     const depth=Math.abs(cos(2*pi*h))*(1-flat)
     return [x+57*depth*cos(h*4*pi+t),y+depth*61*sin(h*6*pi-1.6*t)]
   },paint,.58,.86,28)
   for(let j=0;j<68;j++){
     const [x,y]=at(j/68,0)
     const color=x<850?blue:x>1090?green:aqua
     c.save();c.globalCompositeOperation='lighter'
     flare(x,y,129,color,.079*(1-.5*flat));c.restore()
   }
   for(const v of [-1.1,1.36]){
     band((h,w)=>at(h,v+w*.31),paint,.28,.58,14)
   }
   if(open<1)spark(960,540,156,aqua,(1-open)*.93)
   for(let i=0;i<18;i++){
     const h=(i*.382+.113*t)%1,[x,y]=at(h,i%3===0?.85:-.57)
     const color=x<850?blue:x>1090?green:aqua
     spark(x,y,i%6===0?173:22+16*cos(i+t),color,i%6===0?.96:.61)
   }
 })
}
function signature(text,start,sub,subStart,alpha=1){
 group(0,0,1,alpha,()=>{
   const a=1-(1-u(start,start+.52))**4
   group(960,490+36*(1-a),.9+.1*a,a,()=>{
     if(text==='Команда')label(text,0,0,131,ramp(-254,254,true),800)
     else{
       c.font='800 116px Inter';c.letterSpacing='-5px'
       const first='Human Guided',last='SDLC',l=c.measureText(first).width,r=c.measureText(last).width
       const left=-(l+r+32)/2
       label(first,left,0,116,white,800,'left',-5/116)
       label(last,left+l+32,0,116,ramp(left+l+32,-left,true),800,'left',-5/116)
     }
   })
   const b=p(subStart,subStart+.47)
   group(960,606+12*(1-b),1,b,()=>{
     label(sub,0,0,51,white,400,'center',.021)
     const d=c.measureText(sub).width/2+68
     for(const side of [-1,1])group(side*d,0,1,1,()=>{c.scale(1,.064);flare(0,0,56,side===-1?blue:green,1)})
   })
 })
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
     orbit(i%3,x,y,far?82:59,1,.43*separation)
   }
   group(0,0,1,separation*(1-p(6.76,7.26)),()=>{
     rise('Как работать с агентами',960,317,98,3.9,white,800)
     rise('всей командой?',960,435,118,4.52,ramp(560,1360,true),800)
   })
 }
 group(0,0,1,1-p(1.16,1.81),()=>{
   label('AI-сессия',960,884,70,white,800)
 })
 group(0,0,1,1-p(3.55,3.98),()=>rise('Отдельные AI-сессии',960,162,82,2.22,white,800))
 for(let i=0;i<3;i++){
   const on=p(7.52+i*.86,7.94+i*.86)
   const emphasis=on*(1-p(8.35+i*.86,8.86+i*.86))
   const join=s(14.03,14.95)
   const x=960+(i-1)*space*(1-.22*separation)*(1-.18*join)
   const y=mix(lane+sin(t*1.12+i*2.7)*17,540,join)
   const r=radius*(1-.32*separation+.055*emphasis-.16*tilt)
   if(t<15.08)orbit(i,x,y,r*(1+join*(i===1?-.82:.82)),1+.42*join,1-p(14.32,15.08))
   group(x,y,r/200,1-p(14,14.47),()=>{
     flare(0,0,142,ink,.96)
     const txt=['.md','</>','✓'][i]
     label(txt,0,0,62,[ice,white,lime][i],600)
   })
   group(x,y+radius+70-43*separation,1,(1-focus)*(i===1?p(2.08,2.54):p(2.5,2.82)),()=>{
     label(['Требование','Код','Тесты'][i],0,0,44)
     label(['spec.md','src/main.ts','test.run'][i],0,52,27,[ice,lilac,lime][i],400,'center',0)
   })
   group(0,0,1,focus*(1-p(13.98,14.65)),()=>{
     rise(['Анализ','Разработка','Тестирование'][i],x,151,63,7.54+i*.86,[ice,lilac,lime][i],800)
     rise(['Уточнить условия','Изменить код','Проверить поведение'][i],x,737,39,10.96+i*.12)
     rise(['Редактор','Репозиторий','Терминал'][i],x,801,33,11.86+i*.12,'#c0dedf',400)
     rise(['spec.md','main.ts','report.txt'][i],x,899,45,12.53+i*.085,[ice,lilac,lime][i])
   })
 }
 infinity(s(15.02,16.06),p(14.2,14.96),s(18.48,19.51))
 signature('Human Guided SDLC',15.74,'Единый сценарий',16.65,1-p(18.38,18.86))
}
function page(x,y,w,h,ang,color,a,content){
 group(x,y,1,a,()=>{
   c.beginPath();c.roundRect(-w/2,-h/2,w,h,Math.min(w,h)*.053);c.fillStyle=color;c.fill()
   if(content)content()
 },ang)
}
function handoff(){
 field(.3*p(18.94,19.5))
 const move=s(19.08,20.23),pass=s(20.76,22.17),fan=p(19.05,19.68)*(1-p(20.05,21.03))
 const x=340+620*move+340*pass,y=540-48*sin(move*pi)
 infinity(1,1-.48*move,s(18.48,19.51))
 group(0,0,1,1-p(21.85,22.17),()=>{
   rise('Пример Flow',960,154,43,19.02,lilac)
   rise('Агент',364,222,83,19.2,white,800)
   rise('готовит',364,318,57,19.42,ice)
   rise('Инженер',1510,222,78,20.54,white,800)
   rise('проверяет',1510,318,54,20.78,lime)
   rise('Спецификация',960,862,76,19.83,white,800)
 })
 group(x,y,.23+.77*move-.23*pass,p(18.94,19.28),()=>{
   for(let i=9;i>=1;i--){
     const f=i/9
     page(-f*(30+165*fan),f*(18-50*fan),310,393,-f*.48*fan,
          'hsl('+(188-36*f)+',96%,'+(16+17*f)+'%)',.83)
   }
   const glass=c.createLinearGradient(-150,-190,150,190)
   glass.addColorStop(0,'#c7ffff');glass.addColorStop(.44,'#4de9e5');glass.addColorStop(1,'#63ff63')
   page(0,0,310,393,0,glass,1,()=>{
     label('spec.md',-119,-122,48,ink,600,'left')
     for(let i=0;i<7;i++){
       c.fillStyle=ink;c.fillRect(-117,-45+27*i,[204,166,224,112,0,195,124][i]*p(19.12+i*.095,19.81+i*.095),9)
     }
   })
 },-.34*(1-move)+.075*pass)
}
function reveal(){
 const cut=s(21.84,22.57),zoom=s(22.69,23.91)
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
 const arrive=s(25.61,26.39)
 field(.24)
 const close=s(28.33,28.99),expand=s(29.04,29.8)
 infinity(1-close+expand)
 signature('Команда',26.03,'управляет инженерным процессом.',26.32,1-p(28.24,28.52))
 signature('Human Guided SDLC',29.62,'управляет его исполнением.',30.62)
 if(arrive<1){
   c.save();c.beginPath();c.rect(0,0,W,H*(1-arrive));c.clip();reveal();c.restore()
 }
}
function draw(second){
 t=second;c.imageSmoothingQuality='high'
 if(t<18.94)opening()
 else if(t<21.84)handoff()
 else if(t<25.61)reveal()
 else ending()
}
const clock={get time(){return t},set time(v){draw(v)}}
for(const [id,at] of Object.entries({sessions:0,scale:3.8,orchestration:14.6,workflow:19.26,editor:22.28,message:26.17}))tl.addLabel(id,at)
tl.to(clock,{time:duration,duration,ease:'none'},0)
draw(0)
window.ready=Promise.all([ui.decode(),...[400,600,800].map(w=>document.fonts.load(w+' 90px Inter','Тест AI'))]).then(()=>draw(t))

}
