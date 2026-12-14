// Opt-in terminal layout for the 16:9 animatic. Derive each layer from the timeline.
const renderWindows = (() => {
const mix=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a))),ease=(x,a,b)=>{let v=mix(x,a,b);return v*v*(3-2*v)}
function box(x,y,w,h,color,r=0){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()}
function str(text,x,y,size,color,weight=400,font='Inter',align='left',spacing=0){
 c.font=weight+' '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.letterSpacing=spacing+'px'
 c.fillText(text,x,y);return c.measureText(text).width
}
function line(d,col,width=3,fill=false){const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p)}c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=col;c.stroke(p)}
function group(x,y,a,k,body){if(a<=0)return;c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha*=a;body();c.restore()}
const icons={term:'M4 3H28Q31 3 31 6V26Q31 29 28 29H4Q1 29 1 26V6Q1 3 4 3M7 10L13 16L7 22M17 22H24',dir:'M2 9V6Q2 4 5 4H12L16 9H28Q30 9 30 12V25Q30 28 27 28H5Q2 28 2 25ZM3 12H29',check:'M3 16L12 25L29 7',play:'M8 3L28 16L8 29Z',key:'M17 18A9 9 0 1 0 14 15L2 27V31H8L10 28V25H14V22H17ZM22 9L23 10',go:'M4 16H27M17 6L27 16L17 26',prompt:'M7 5L19 16L7 27',back:'M26 6V20H6M14 12L6 20L14 28'}
const icon=(name,x,y,s,col)=>group(x,y,1,s/32,()=>line(icons[name],col,2.4))
const white='#f3f6fb',green='#74e5a5',mono='Code'

let back
function background(){
 if(back){c.drawImage(back,0,0);return}
 let grad=(x,y,X,Y,colors)=>{let g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 box(0,0,W,H,grad(0,0,1790,1030,['#33274d','#7366ba','#9cbdfa','#c4c0ff']))
 function wave(data,fill){c.fillStyle=fill;c.fill(new Path2D(data))}
 wave('M0 94 C660 625 1110 -150 1920 36 L1920 1080H0Z',grad(0,80,330,786,['#c4c2fc','#9a8deb','#5439a5','#282251']))
 wave('M250 1080 C1270 627 1205 81 1920 -76V1080Z',grad(1155,364,1510,897,['#bbbafa','#888be7','#7756bd','#513291']))
 wave('M0 1078 C660 620 1538 1118 1920 310V1080H0Z',grad(980,710,1090,1180,['#f5cbef','#ce99d6','#986aca','#513b98']))
 back=document.createElement('canvas');back.width=W;back.height=H;back.getContext('2d').drawImage(field,0,0)
}


function pane(x,y,width,height,number,folder,running){
 c.save();c.shadowColor='#16112e60';c.shadowBlur=42;c.shadowOffsetY=24
 box(x,y,width,height,'#161525',30)
 c.restore()
 box(x,y,width,height,'#ffffff5a',30)
 box(x+2,y+2,width-4,height-4,'#191826',28)
 box(x+2,y+2,width-4,106,'#29283c',[28,28,0,0])
 box(x+2,y+107,width-4,2,'#43435b')
 icon('term',x+45,y+37,40,'#bdb3ff')
 str('Окно '+number,x+108,y+59,35,white,600)
 icon('dir',x+width/2-177,y+39,33,'#b7b2c9')
 str(folder,x+width/2-123,y+58,34,'#d7d2ea',400,mono)
 if(running){
 box(x+width-288,y+49,15,15,green,8)
 str('Работает',x+width-253,y+59,31,green,600)
 }else [0,1,2].forEach(i=>box(x+width-140+i*39,y+49,15,15,'#87829f',8))
}



function command(row,x,y) {
  const size=Math.min(42,Math.floor(1580/(row.length*.60205)))
  const parts=row.split(/(HGSDLC_SECRET_STORE_ENCRYPTION_KEY|export|cd\b|npm|\.\/gradlew|curl|git\b|openssl|'<[^>]+>'|--?[\w.-]+|https?:\/\/\S+|\b32\b)/g)
  let n=0
  for(const s of parts){
    const color=/^(git|openssl|export|cd|npm|\.\/gradlew|curl)$/.test(s)?'#b4a1ff':/^(-|HGS)/.test(s)?'#92e1ff':/^('|http|32)/.test(s)?'#ffdb95':'#f9f8ff'
    if(s) str(s,x+n*size*.60205,y,size,color,400,mono)
    n+=s.length
  }
}
function content(p,elapsed,speech) {
  const pos=p.active-(p.move?1-ease(elapsed,0,.26):0)
  const top=222+pos*99-44
  if(p.type!=='health'){
    box(36,top,1684,88,'#333050',6)
    box(36,top,5,88,'#b3a2ff',3)
  }
  p.rows.forEach((s,j)=>group(36,222+j*99,j===p.active?1:.76,1,()=>{
    icon('prompt',24,-18,36,'#b8a7ff')
    command(s,78,0)
  }))
  const at=(p.at||0)*speech
  if(p.type==='health'){
    const n=str('{"status":"',114,343,48,white,400,mono)
    str('UP',114+n,343,48,green,400,mono)
    str('"}',114+n+57.8,343,48,white,400,mono)
  }else if(p.type==='prompt'){
    group(62,350,ease(elapsed,at,at+.18),1,()=>{
      icon('check',0,-16,32,green)
      str(p.result,52,0,38,white,400,mono)
      icon('prompt',0,62,36,'#b8a7ff')
      box(53,61,19,38,'#b8a7ff')
    })
  }else if(p.result){
    group(63,p.type==='log'?370:551,ease(elapsed,at,at+.18),1,()=>{
      icon('check',0,-16,32,green)
      str(p.result,59,0,36,white,400,mono)
    })
  }
  if(p.note){
    group(65,p.type==='health'?479:530,ease(elapsed,p.type==='health'?speech*.44:.3,p.type==='health'?speech*.5:.54),1,()=>{
      icon('go',0,-17,34,'#b8a7ff')
      str(p.note,56,0,38,'#e1d9ff',400,p.type==='health'?mono:'Inter')
    })
  }
}
return (shot,elapsed,caption)=>{
  c.save()
  background()
  const current=shot.pane.number
  const windows=shots.slice(0,shots.indexOf(shot)+1).filter(s=>s.pane)
  const progress=shot.pane.open?ease(elapsed,0,.34):1
  const y=[0,144,195,264]
  for(let n=1;n<=current;n++){
    const layer=current-n, item=windows.findLast(s=>s.pane.number===n)
    if(!item)continue
    const age=layer?item.duration:elapsed
    const p=item.pane
    const top=layer?y[current]-layer*120+(y[current-1]-y[current]+120)*(1-progress):y[current]+(1-progress)*70
    const scale=1-.06*(layer?layer-1+progress:0)
    group(960-878*scale,top,layer?1:progress,scale,()=>{
      pane(0,0,1756,680-(n-1)*46,n,p.folder,p.running&&age>=(p.at||0)*item.speech)
      if(!layer || (layer===1&&progress<1)) content(p,age,item.speech)
    })
  }
  if(caption){
    const text=caption.text
    c.font='400 42px Inter';c.letterSpacing='0px'
    const size=Math.min(42,Math.floor(42*1660/c.measureText(text).width))
    c.font='400 '+size+'px Inter'
    const len=c.measureText(text).width
    box(960-len/2-34,922,len+68,92,'#111122ed',22)
    str(text,960,969,size,white,400,'Inter','center')
  }
  c.restore()
}
})()
