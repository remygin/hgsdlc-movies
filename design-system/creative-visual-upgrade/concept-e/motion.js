// A continuous strand with a rotating cross section. Project & depth sort short strips.
const c=document.querySelector('#optics').getContext('2d'),ui=document.querySelector('#source')
const {sin,cos,PI,exp,pow}=Math, tau=2*PI
const clip=x=>Math.max(0,Math.min(x,1)),mix=(x,y,p)=>x+(y-x)*p
function step(t,a,d=1){let u=clip((t-a)/d);return u*u*u*(10+u*(6*u-15))}
const key=(t,a,b,d=.75)=>step(t,a,d)-step(t,b,d)
function label(s,x,y,size,color='#f7f8ff',align='center',w=600,track=-.054){
 c.fillStyle=color;c.font=w+' '+size+'px Inter';c.textAlign=align;c.textBaseline='middle'
 c.letterSpacing=size*track+'px';c.fillText(s,x,y)
}
function haze(x,y,r,hex){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,hex);g.addColorStop(1,hex.slice(0,7)+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function strand(t,cx,cy,r,mode,thick=1,phase=0){
 const parts=[],N=246
 if(mode==="still") t=5.1
 const bend=mode==='hero'?step(t,10.7,1.5):0
 const paper=mode==='context'?step(t,11,1.75):0
 const loop=mode==='run'?step(t,7.25,1.38):0
 const pts=[[-.68,-.94],[.27,-.94],[.68,-.53],[.68,.94],[-.68,.94],[-.68,-.94]]
 function axis(u){
   const a=tau*u+phase,b=.58*t+.65*sin(.82*t)+phase
   let x=cos(a)*(.92+.20*cos(3*a+b)),y=sin(a)*(.85+.21*cos(3*a+b)),z=.57*sin(2*a+b)
   const turn=.9*sin(.85*t+phase)
   let h=y*cos(turn)-z*sin(turn);z=y*sin(turn)+z*cos(turn);y=h
   if(mode==='hero'){
      const f=step(t,5.6,1.35)
      x=mix(x,5*u-2.5,f);y=mix(y,.376*sin(2*a-2*t)+.18*cos(a+t),f)
      x=mix(x,1.8*u-.9,bend);y=mix(y,u<.37?-.08+u*1.72:.556-(u-.37)*1.94,bend);z*=1-bend
   }
   if(mode==='context'){
      let i=Math.min(4,Math.floor(5*u)),p=u*5-i
      x=mix(x,mix(pts[i][0],pts[i+1][0],p),paper);y=mix(y,mix(pts[i][1],pts[i+1][1],p),paper);z*=1-paper
   }
   if(mode==='run'||mode==='still'){
      const v=mode==='still'?6.7:t
      x=1.36*cos(a);y=.86*sin(a)+.11*sin(2*a+v);z=.52*cos(a+v)
      if(mode==='run'){x+=loop*.16*sin(2*a+t);y+=.24*sin(3*a)*sin(PI*loop)}
   }
   const lens=1+.14*z
   return [cx+r*x*lens,cy+r*y*lens,z]
 }
 let last
 for(let i=0;i<=N;i++){
   let u=i/N,p=axis(u),q=axis(u+.0002),ang=Math.atan2(q[1]-p[1],q[0]-p[0])
   const twist=mix(cos(u*tau*2-1.25*t+phase),.62,bend+paper*.87)
   const width=r*.214*thick*(.20+.80*Math.abs(twist))*(1+p[2]*.34)
   const vx=-sin(ang)*width,vy=cos(ang)*width
   let v=[p[0]-vx,p[1]-vy,p[0]+vx,p[1]+vy,p[2],twist,u]
   if(last)parts.push([last,v])
   last=v
 }
 parts.sort((a,b)=>a[1][4]-b[1][4])
 for(const [p,q] of parts){
   const g=c.createLinearGradient(q[0],q[1],q[2],q[3]),k=q[5]>0,
     flash=pow(.5+.5*cos(tau*q[6]*3-t*2.7),7)
   const colors=k?['#ecfbff','#7698ff','#2532c5','#4758ec','#bdcaff','#fff2dd']:['#fff5ce','#ffb094','#c990ff','#515afa','#8397ff','#f4f4ff']
   ;[0,.045,.36,.78,.967,1].forEach((a,i)=>g.addColorStop(a,colors[i]))
   c.fillStyle=g;c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);c.lineTo(q[2],q[3]);c.lineTo(p[2],p[3]);c.closePath()
   c.fill();c.strokeStyle=g;c.lineWidth=1.1;c.stroke()
   c.fillStyle='rgba(4,6,40,'+clip(.24-.33*q[4])+')';c.fill()
   if(flash>.05){c.fillStyle='rgba(255,230,193,'+flash*.56+')';c.fill()}
   for(let j=0;j<=8;j++){
     let a=j/8
     c.strokeStyle=j===0||j===8?'#fbfeffbf':'#f6fcff3b';c.lineWidth=j===8?1.9:.7
     c.beginPath();c.moveTo(mix(p[0],p[2],a),mix(p[1],p[3],a));c.lineTo(mix(q[0],q[2],a),mix(q[1],q[3],a));c.stroke()
   }
 }
}
function draw(t){
 c.fillStyle='#060711';c.fillRect(0,0,1920,1080)
 haze(1030+520*sin(.42*t),460,1020,'#2b307083');haze(1700,810+90*cos(t),740,'#39276763')
 function type(a,b,x,y,s,size=132,align='left',color='#f7f8ff'){
   const v=step(t,a,.83),w=step(t,b,.66)
   if(!v||w===1)return
   c.save();c.beginPath();c.rect(0,y-size*.66,1920,size*1.36);c.clip()
   label(s,x,y+size*1.35*(1-v-w),size,color,align,size>62?600:400,size>62?-.065:-.016);c.restore()
 }
 if(scene==='hero'){
   const fly=step(t,-.28,1.7),toward=step(t,2.52,1.2),pan=step(t,5.55,1.5),leave=step(t,10.63,1.5)
   strand(t,1370-820*toward+410*pan+350*leave,520,325+970*(1-fly)+22*sin(t)*(1-pan)+48*pan-55*leave,'hero')
   type(-.27,2.57,181,432,'Вы + AI',174);type(.02,2.6,190,595,'Ошибка исправлена',61,'left','#c6d3ff')
   type(2.9,5.17,1010,406,'Пример',139);type(3.12,5.34,1010,557,'в чате',139)
   type(6.27,10.41,960,156,'Общий процесс',97,'center')
   const pos=step(t,7.02,2.95)
   type(6.6,10.43,215,869,'Агент',73);type(8.35,10.63,1650,869,'Инженер',73,'right')
   if(t>6&&t<11.36){
     c.save();c.globalAlpha=key(t,6,10.5);let x=346+1228*pos,u=((x-960)/373+2.5)/5,y=520+373*(.376*sin(2*tau*u-2*t)+.18*cos(tau*u+t))
     haze(x,y,160,'#ffb7788f');c.translate(x,y);c.rotate(-.16+.32*pos);c.fillStyle='#fff0dc';c.fillRect(-120,-46,240,92);label('Примеры',0,0,43,'#151326');c.restore()
   }
   type(10.98,16,165,401,'Инженер',60,'left','#bfc9ff');type(11.5,16,157,557,'Принято',155)
 }else if(scene==='context'){
   let join=step(t,7.54,1.76),release=step(t,10.96,1.66)
   const x=1390-430*join-483*release,y=523
   for(let i=2;i>=0;i--){
      const v=[1,step(t,1.45,1.9),step(t,3.8,2.4)][i];if(!v)continue
      c.save();c.globalAlpha=v*(i?1-release:1)
      strand(t,x+(1-v)*850,y+(1-v)*(i===2?620:-530),296+66*i*(1-release),'context',i?.37:1,i*1.8);c.restore()
   }
   type(-.26,7.52,174,303,'Задача',124);type(1.37,7.16,174,452,'Инструкция',110)
   type(3.85,7.78,176,653,'Файл с правилом',70,'left','#ffd0af');type(4.5,7.85,178,733,'ссылка с прошлого шага',52)
   c.save();c.globalAlpha=key(t,7.88,11.02,.58);haze(960,542,328,'#060711ff');haze(960,542,265,'#060711ff');c.restore()
   type(8.05,10.8,960,504,'Код',112,'center');type(8.19,10.93,960,611,'в рабочей копии',45,'center')
   type(11.53,16,910,344,'Ожидаемый результат',56,'left','#c3cbff');type(11.82,16,900,481,'Примеры',131);type(12.05,16,900,607,'брони',131)
   if(release){c.save();c.globalAlpha=step(t,12.05,.62);label('11:00',x,y,86);c.restore()}
 }else{
   const spread=step(t,3.05,1.65),returning=step(t,7.2,1.35),finish=step(t,11.38,1.5)
   if(t<4.7){
     c.save();c.globalAlpha=1-step(t,3.11,.82)
     strand(t,1330,540,470,'version')
     type(-.22,3.05,154,376,'Flow 0.1',143);type(.24,3.15,161,519,'Опубликован',65)
     if(ui.naturalWidth){
       let p=step(t,.12,1.74),w=854+96*p,h=w*51/258
       c.save();c.translate(1280-45*p,603);c.rotate(-.18*(1-p));c.drawImage(ui,194,456,516,102,-w/2,-h/2,w,h);c.restore()
     }c.restore()
   }
   if(spread){
     c.save();c.globalAlpha=step(t,3.4,.72)
     let a=960-433*spread,b=960+433*spread
     strand(t,b,406,217,'still',.65,1.5);strand(t,a,406,209+8*returning,'run',1)
     c.globalAlpha=step(t,3.98,.49)
     label('Учебный пример   /   Flow 0.1',960,133,42,'#ccceea','center',400,0)
     label('Run 02',b,369,69);label('Отмена встречи',b,455,41)
     label('Run 01',a,369,69);label('Двойная бронь',a,455,41)
     type(5.65,16,527,714,'Подготовить примеры',47,'center','#c4cffa')
     type(6.13,10.84,527,795,'Попытка 1',56,'center')
     type(7.56,10.87,527,886,'На доработку',60,'center','#ffc59e')
     type(11.18,16,527,795,'Попытка 2',56,'center','#ffc59e')
     type(11.89,16,527,901,'С 11:00 можно',81,'center')
     if(finish){c.strokeStyle='#ffcfad';c.lineWidth=4;c.beginPath();c.moveTo(260,968);c.lineTo(260+529*finish,968);c.stroke()}
     c.restore()
   }
 }
}
let time=0
const clock={get frame(){return time},set frame(t){time=t;draw(t)}}
tl.to(clock,{frame:16,duration:16,ease:'none'},0)
draw(0)
Promise.all([ui.decode(),...[400,600].map(w=>document.fonts.load(w+' 90px Inter','Файл AI'))]).then(()=>draw(time))
