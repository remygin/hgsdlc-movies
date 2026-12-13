// Runs inside buildScene alongside Academy identity and connection components.
// One Canvas for the whole film, as in the Academy Showcase. No per-frame state.
const field = document.getElementById('field')
const c = field.getContext('2d',{alpha:false,willReadFrequently:true})
const {width:W, height:H} = field
const {white,ink,muted,ice,mint,aqua} = T.brand
const {sin,cos,PI} = Math
const smooth = x => x*x*(3-2*x)
const phase = (v,a,b) => smooth(Math.min(1,Math.max(0,(v-a)/(b-a))))
const wide = W>H, x0 = W*.1, width = W*.8, header = H*.1+20, bottom = H*.9-148
let t = 0

function flare(x,y,r,hue,a) {
  c.save()
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,hue)
  g.addColorStop(1,hue+'00')
  c.globalAlpha *= a
  c.fillStyle = g
  c.fillRect(x-r,y-r,r*2,r*2)
  c.restore()
}
function spark(x,y,r,hue,a) {
  flare(x,y,r,hue,a*.4)
  flare(x,y,r*.33,hue,a)
  flare(x,y,r*.12,white,a)
}

// Fit whole words first. Keep exact case and punctuation in identifiers and commands.
function lines(str,x,y,space,style,rows,color=white,align='center',limit=Infinity) {
  if (!str) return
  const [base,weight,tracking] = T.styles[style]
  const paragraphs = str.trim().split(/\r?\n/).map(s=>s.split(' '))
  let size = Math.min(base,limit), block
  for (; size>=22; size-=2) {
    c.font = weight+' '+size+'px '+T.font
    c.letterSpacing = size*tracking+'px'
    block = []
    for (const [first,...words] of paragraphs) {
      block.push(first)
      for (const word of words) {
        const phrase = block.at(-1)+' '+word
        if (c.measureText(phrase).width>space) block.push(word)
        else block[block.length-1] = phrase
      }
    }
    if (block.length<=rows && block.every(line=>c.measureText(line).width<=space)) break
  }
  if (size<22) throw Error('Сократите надпись или разбейте её на два плана: '+str)
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  block.forEach((s,i)=>c.fillText(s,x,y+(i-(block.length-1)/2)*size*1.23))
}

// The short signature shares the first frame with the practical task.
function headingStrip(shot) {
  lines('Human Guided SDLC Academy',x0,header,width*.54,'label',1,
    gradient(x0,0,x0+width*.47,0,T.brand.signature),'left',wide?32:26)
  lines(shot.tag,W-x0,header,width*.44,'label',1,muted,'right',wide?32:26)
  if (shot.label && shot.label!==shot.tag) {
    lines(shot.label,W-x0,header+40,width,'label',1,mint,'right',wide?32:26)
  }
}
function title(shot,u) {
  const x = wide ? W*.74 : W/2, y = wide ? H*.45 : header+(bottom-header)*.26
  const r = wide ? 269 : Math.min(300,(bottom-header)*.22)
  const paint = gradient(x-r,0,x+r,0,T.brand.trail)
  c.save()
  c.translate(x,y)
  c.lineWidth = 2
  c.strokeStyle = paint
  for (let j=-12;j<=12;j++) {
    c.beginPath()
    for (let i=0;i<=120;i++) {
      const q = i*PI/60
      const k = r*(1-.12*(1-phase(u,0,.4)))+j*2.7*sin(q*3+t)
      const dx = k*cos(q), dy = k*.72*sin(q*2)+j*2.4*cos(q*2-t)
      if (i) c.lineTo(dx,dy)
      else c.moveTo(dx,dy)
    }
    c.globalAlpha = j ? .25 : 1
    c.stroke()
  }
  c.restore()
  const top = wide ? H*.42 : header+(bottom-header)*.64
  const left = wide ? x0 : W/2, span = wide ? W*.44 : width
  const align = wide ? 'left' : 'center'
  lines(shot.title,left,top+18*(1-phase(u,0,.2)),span,'chapter',2,white,align,wide?92:68)
  c.save()
  c.globalAlpha *= phase(u,.08,.28)
  lines(shot.detail,left,top+(wide?200:156),span,'term',3,mint,align,wide?44:36)
  c.restore()
}

// Keep the topic on screen as it makes room for the action or result.
function explain(shot,u) {
  const move = phase(u,0,.25), y = (header+bottom)/2
  lines(shot.title,W/2,y-146*move,width,'chapter',2,white,'center',wide?82:62)
  const extend = phase(u,.16,.35)*width*.36
  path([[W/2-extend,y-18],[W/2+extend,y-18]],gradient(x0,0,W-x0,0,T.brand.trail),4)
  c.save()
  const appear = phase(u,.22,.38)
  c.globalAlpha *= appear
  lines(shot.detail,W/2,y+124+20*(1-appear),width,'phrase',3,mint,'center',wide?58:42)
  c.restore()
}

function diagram(shot,u,top,end) {
  const n = shot.labels.length
  const step = (wide ? width : end-top)/n
  const w = wide ? step*.77 : width*.94
  const h = wide ? 182 : Math.min(170,step*.6)
  const points = shot.labels.map((str,i)=>{
    const x = wide ? x0+(i+.5)*step : W/2
    const y = wide ? (top+end)/2 : top+(i+.5)*step
    const start = i*.38/(n-1)
    const enter = phase(u,start,start+.11)
    const chosen = phase(u,start+.09,start+.31)
    const hue = i ? mint : ice
    c.save()
    c.globalAlpha *= enter
    c.translate(x,y+24*(1-enter))
    const a = w/2, b = h/2
    const rim = [[-a,-b],[a-18,-b],[a,18-b],[a,b],[-a+18,b],[-a,b-18],[-a,-b]]
    path(rim,hue,2,gradient(-a,-b,a,b,[T.brand.surface,ink,T.brand.deep]))
    flare(0,0,w/2,hue,chosen*.12)
    lines(str,0,0,w-36,'term',2,chosen>.5?hue:white,'center',Math.min(46,h*.36))
    c.restore()
    return [x,y,enter===1]
  })
  for (let i=1;i<n;i++) {
    const [x,y,from] = points[i-1], [xx,yy,to] = points[i]
    const dx = wide ? w/2 : 0, dy = wide ? 0 : h/2
    const at = i*.38/(n-1)+.11
    connection([x+dx,y+dy,from],[xx-dx,yy-dy,to],phase(u,at,at+.13),{
      hue:aqua,arrow:true,pulse:phase(u,at+.13,at+.29),opacity:1-phase(u,.91,.99)
    })
  }
}
function code(shot,u,top,end) {
  const y = (top+end)/2
  const h = Math.min(300,end-top)
  c.fillStyle = ink
  c.fillRect(x0,y-h/2,width,h)
  path([[x0,y-h/2],[x0,y+h/2]],ice,5)
  c.save()
  c.beginPath()
  c.rect(x0,y-h/2,width*phase(u,0,.38),h)
  c.clip()
  lines(shot.detail,x0+34,y,width-68,'code',4,mint,'left')
  c.restore()
}
function still(shot,u,top,end) {
  const image = document.getElementById(shot.image)
  const w = image.naturalWidth, h = image.naturalHeight
  if (!(w && h)) return // decode() below repaints at the current time
  const scale = Math.min(width/w,(end-top)/h)
  const [x,y,rw,rh] = shot.focus || [0,0,1,1]
  const zoom = Math.min(width/(w*rw*1.15),(end-top)/(h*rh*1.15),scale*4)
  const q = phase(u,.16,.48)
  const k = scale+q*Math.max(0,zoom-scale)
  const center = (top+end)/2
  const left = W/2-w*k*(.5+q*(x+rw/2-.5))
  const upper = center-h*k*(.5+q*(y+rh/2-.5))
  c.save()
  c.beginPath()
  c.rect(x0,top,width,end-top)
  c.clip()
  c.imageSmoothingQuality = 'high'
  c.drawImage(image,left,upper,w*k,h*k)
  if (shot.focus) {
    c.globalAlpha *= phase(u,.1,.24)
    c.strokeStyle = mint
    c.lineWidth = 5
    c.strokeRect(left+x*w*k-4,upper+y*h*k-4,rw*w*k+8,rh*h*k+8)
  }
  c.restore()
}
function shotAt(shot,elapsed) {
  const u = Math.min(1,elapsed/(shot.speech || shot.duration))
  if (shot.kind==='title') return title(shot,u)
  if (shot.kind==='explain') return explain(shot,u)
  const detail = shot.kind!=='code' && shot.detail
  const band = header+(shot.label ? 44 : 0)
  const top = band+192, end = bottom-(detail ? 104 : 0)
  lines(shot.title,W/2,band+98,width,'chapter',2,white,'center',wide?60:52)
  if (shot.kind==='diagram') diagram(shot,u,top,end)
  if (shot.kind==='code') code(shot,u,top,end)
  if (shot.kind==='still') still(shot,u,top,end)
  if (detail) lines(detail,W/2,bottom-45,width,'label',2,muted)
}
function renderAt(value) {
  t = value
  const shot = shots.findLast(s=>s.start<=t) || shots[0]
  const elapsed = t-shot.start
  atmosphere()
  headingStrip(shot)
  c.save()
  const q = phase(elapsed,0,Math.min(.32,shot.duration*.16))
  if (shot.transition==='wipe') {
    c.beginPath()
    c.rect(0,0,W*q,H)
    c.clip()
  } else if (shot.transition!=='cut') {
    c.globalAlpha *= q
    if (shot.transition==='slide') c.translate(100*(1-q),0)
  }
  shotAt(shot,elapsed)
  c.restore()
  const caption = shot.captions.find(s=>t>=s.start && t<s.end)
  if (caption) {
    c.fillStyle = ink
    c.fillRect(x0,H*.9-128,width,128)
    lines(caption.text,W/2,H*.9-64,width-32,'subtitle',2)
  }
}
const clock = {get time(){return t}, set time(value){renderAt(value)}}
for (const shot of shots) tl.addLabel(shot.id,shot.start)
tl.fromTo(clock,{time:0},{time:duration,duration,ease:'none',immediateRender:false},0)
renderAt(0)
window.ready = Promise.all([
  ...[400,600,800].map(w=>document.fonts.load(w+' 44px Inter','Тест AI')),
  ...shots.filter(s=>s.image).map(s=>document.getElementById(s.image).decode())
]).then(()=>renderAt(t))
