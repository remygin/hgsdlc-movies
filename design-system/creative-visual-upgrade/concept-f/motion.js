const c=document.querySelector('#press').getContext('2d'),ui=document.querySelector('#proof')
const ink='#141411',paper='#f7eed2',red='#ff4728',tau=2*Math.PI
const k=(x)=>Math.min(1,Math.max(0,x)),ramp=(t,a,d=.58)=>k((t-a)/d),soft=x=>x*x*(3-2*x)
const go=(t,a,d)=>1-(1-ramp(t,a,d))**4
function block(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function pivot(x,y,ang,fn){c.save();c.translate(x,y);c.rotate(ang);fn();c.restore()}
function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function type(s,x,y,size,color=ink,max=1730,align='center',weight=900){
 c.font=weight+' '+size+'px Inter';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.letterSpacing=-size*(weight===900?.046:.022)+'px';c.fillText(s,x,y,max)
}
function burst(x,y,r,a,col){
 pivot(x,y,a,()=>{for(let i=0;i<14;i++){c.rotate(tau/14);block(-r*.075,-r,r*.15,2*r,col)}})
}
function mesh(x,y,r,t,color){
 for(let j=-15;j<=15;j++)for(let i=-15;i<=15;i++){
   let f=1-(i*i+j*j)/225
   if(f>0)dot(x+i*r/15,y+j*r/15,r/33*Math.sqrt(f)*(.84+.16*Math.cos(t*2+i*.5)),color)
 }
}
function draw(t){
 function band(s,x,y,w,h,ang,col=red,fg=ink){
    pivot(x,y,ang,()=>{block(-w/2,-h/2,w,h,col);type(s,0,0,h*.72,fg,w-95)})
 }
 function line(s,y,size,a,col=ink,x=960,m=1710){
   const f=go(t,a,.74)
   c.save();c.beginPath();c.rect(0,y-size*.56,1920,size*1.12);c.clip();type(s,x,y+(1-f)*size*1.13,size,col,m);c.restore()
 }
 function sweep(a,dir,color,fn){
   let p=soft(ramp(t,a-.32,.68))
   if(!p)return
   c.save();c.beginPath()
   if(dir){c.moveTo(0,0);c.lineTo(2200*p-264,0);c.lineTo(2200*p,1080);c.lineTo(0,1080)}
   else {c.moveTo(0,1080);c.lineTo(0,1090-1400*p);c.lineTo(1920,1380-1400*p);c.lineTo(1920,1080)}
   c.closePath();c.clip();block(0,0,1920,1080,color);fn();c.restore()
 }
 block(0,0,1920,1080,paper)
 if(scene==='hero'){
    mesh(1440,480,660,t,red)
    pivot(930,418,0,()=>{type('ВЫ',-518,0,401,ink,610);type('AI',454,0,505,ink,580)})
    pivot(957,420,Math.PI*go(t,-.25,1.3)+t*.1,()=>{block(-146,-36,292,72,red);block(-36,-146,72,292,red)})
    band('ОШИБКА ИСПРАВЛЕНА',960,825+455*(1-go(t,.66)),1430,153,-.065,ink,paper)
    sweep(3.12,true,red,()=>{
       const f=go(t,3,1.2)
       type('ЧАТ',958,518,760+1080*(1-f),ink,1650+1850*(1-f))
       band('ПРИМЕР ОСТАЛСЯ ЗДЕСЬ',960+2300*(1-go(t,3.54,.9)),636,2100,170,-.16,paper)
       burst(1590,876,99,t*.5,ink)
    })
    sweep(6.34,false,ink,()=>{
       line('АГЕНТ',255,290,6.12,paper,620,960)
       line('ИНЖЕНЕР',827,301,7.9,paper,1108,1370)
       const f=soft(ramp(t,7.17,3.4))
       pivot(960,520,.08-.16*f,()=>{
         block(-1130,-117,2260,234,red)
         type('ПРИМЕРЫ',-458+916*f,0,151,ink,814)
         const gap=470+916*f
         block(-1040,-4,gap-410,8,ink)
         block(gap-482,-4,1540-gap,8,ink)
       })
       burst(1507,240,122,t+2*f,red)
    })
    sweep(11.13,true,paper,()=>{
       mesh(960,298,558,t,red)
       const p=go(t,11.06,.7)
       pivot(960,353,-.56*(1-p),()=>{c.scale(p,p);dot(0,0,239,red);c.strokeStyle=ink;c.lineWidth=57;c.beginPath();c.moveTo(-124,1);c.lineTo(-34,88);c.lineTo(129,-98);c.stroke()})
    })
 }else if(scene==='context'){
    line('ЗАДАЧА',319,387,-.26);line('ИНСТРУКЦИЯ',742,263,1.05)
    pivot(965,540,Math.PI*go(t,.34),()=>{dot(0,0,99,red);block(-63,-14,126,28,ink);block(-14,-63,28,126,ink)})
    let a=go(t,3.41,.84)
    c.save();c.globalAlpha=a*.91;block(0,0,1920,1080,paper);c.restore()
    const slope=-.19+.13*soft(ramp(t,4.4,3.62))
    band('ССЫЛКА НА ФАЙЛ',960-2320*(1-a),394,2250,213,slope,red)
    band('ПРАВИЛО С ПРОШЛОГО ШАГА',980+2400*(1-go(t,4.35)),651,1800,146,slope,ink,paper)
    sweep(8.27,true,ink,()=>{
       mesh(1460,408,610,t,red);line('КОД',375,536,8.05,paper,736,1230)
       band('В РАБОЧЕЙ КОПИИ',946,786+490*(1-go(t,8.86)),1720,210,-.087,red)
    })
    sweep(11.49,false,paper,()=>{
       burst(955,365,301,t*.31,red);band('ЖДЁМ ОТ АГЕНТА',970,375,1510,181,-.12,ink,paper)
    })
 }else{
    const p=go(t,.1,1.24)
    mesh(1580,580,600,t,ink)
    line('FLOW',348,450,-.36,ink,830,1320)
    pivot(958,689,-.15*(1-p),()=>{
       block(-1090,-142,2180,284,red)
       let w=850+281*p
       if(ui.naturalWidth)c.drawImage(ui,194,456,516,102,-w/2,-w*51/516,w,w*102/516)
    })
    sweep(3.72,true,red,()=>{
       const first=go(t,7.22,1.07),second=go(t,11.5,.84)
       let split=969+402*first
       block(0,0,split,1080,paper)
       type('УЧЕБНЫЙ ПРИМЕР',288,116,34,ink,420,'center',600)
       const run=(x,y,n,title,w)=>{
         type('RUN '+n,x,y,163,ink,w)
         type(title,x,y+142,70,ink,w)
       }
       run(split*.5,402-151*first,'01','Двойная бронь',split-185)
       run((split+1920)*.5,402,'02','Отмена встречи',1920-split-100)
       if(!first){burst(483,783,153,t*.4,ink);burst(1442,783,153,-t*.4,paper)}
       if(first){
         c.save();c.beginPath();c.rect(0,0,split,1080);c.clip()
         band('ПОДГОТОВИТЬ ПРИМЕРЫ',684-1500*(1-first),733,1470,129,0,ink,paper)
         c.save();c.beginPath();c.rect(0,796,split,222);c.clip()
         type('ПОПЫТКА 1',685,883+280*(1-first)-230*second,124,ink,1160)
         type('ПОПЫТКА 2',685,883+230*(1-second),124,ink,1160);c.restore()
         if(second<1)band('НА ДОРАБОТКУ',676+1700*(1-go(t,8.03))-1700*second,568,1280,140,-.068+.08*soft(ramp(t,8.52,2.88)),red)
         c.restore()
       }
    })
 }
}
const stamp={_t:0,get seconds(){return this._t},set seconds(x){this._t=x;draw(x)}}
tl.to(stamp,{seconds:16,duration:16,ease:'none'},0)
tl.fromTo('.hf-bottom-up-letters-char',{opacity:0,yPercent:105,y:0,rotation:7},{opacity:1,yPercent:0,y:0,rotation:0,duration:.54,ease:'back.out(1.23)',stagger:.042},scene==='product'?12.4:12.02)
draw(0)
Promise.all([ui.decode(),...[600,900].map(w=>document.fonts.load(w+' 96px Inter','Файл AI'))]).then(()=>draw(stamp.seconds))
