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
    const start = shot.parallel ? 0 : i*.38/(n-1)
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
  if (shot.parallel) return
  for (let i=1;i<n;i++) {
    const [x,y,from] = points[i-1], [xx,yy,to] = points[i]
    const dx = wide ? w/2 : 0, dy = wide ? 0 : h/2
    const at = i*.38/(n-1)+.11
    connection([x+dx,y+dy,from],[xx-dx,yy-dy,to],phase(u,at,at+.13),{
      hue:aqua,arrow:true,pulse:phase(u,at+.13,at+.29),opacity:1
    })
  }
}
function terminal(shot,u,top,end) {
  const {window:n,output,returned,delay=0} = shot.terminal
  const y = (top+end)/2, h = Math.min(374,end-top)
  c.fillStyle = ink
  c.fillRect(x0,y-h/2,width,h)
  path([[x0,y-h/2],[x0,y+h/2]],ice,5)
  const left = x0+34, span = width-68
  lines('Окно '+n,left,y-137,span*.32,'label',1,ice,'left',32)
  if (n===2) lines('В окне 1 работает приложение',W-left,y-137,span*.68,'label',1,muted,'right',30)
  path([[left,y-98],[W-left,y-98]],T.brand.surface,2)
  const count = shot.detail.split('\n').length
  const multiple = count>1
  lines('Ввод',left,y-(multiple?62:46),120,'label',1,mint,'left',32)
  lines('$ '+shot.detail,left+135,y-(multiple?20:46),span-135,'code',wide?count:count*2,mint,'left',wide?34:29)
  c.save()
  c.globalAlpha *= delay ? phase(u,delay,delay+.05) : 1
  if (output) {
    const reply = y+(multiple?89:38)
    lines('Ответ',left,reply,120,'label',1,muted,'left',32)
    lines(output,left+135,reply,span-135,'code',wide?1:2,white,'left',wide?36:29)
  }
  if (returned) lines('$ ▌',left+135,y+(output?121:38),span-135,'code',1,mint,'left',34)
  c.restore()
}
function code(shot,u,top,end) {
  if (shot.terminal) return terminal(shot,u,top,end)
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
  if (wide && shot.parallel) {
    // Keep the entire screenshot visible alongside readable step names.
    const k = Math.min(width*.4/w,(end-top)/h)
    const left = x0+width*.45
    c.imageSmoothingQuality = 'high'
    c.drawImage(image,x0+width*.23-w*k/2,(top+end-h*k)/2,w*k,h*k)
    shot.labels.forEach((s,i)=>{
      const y = top+(end-top)*(i+.5)/shot.labels.length
      lines('Шаг '+(i+1),left,y-56,width*.54,'label',1,mint,'left',32)
      lines(s,left,y+21,width*.54,'term',2,white,'left',42)
    })
    return
  }
  const scale = Math.min(width/w,(end-top)/h)
  const first = shot.initialFocus && u<shot.focusAt
  const [x,y,rw,rh] = first ? shot.initialFocus : shot.focus || [0,0,1,1]
  const zoom = Math.min(width/(w*rw*1.15),(end-top)/(h*rh*1.15),scale*(shot.focusScale ?? 4))
  const at = shot.focusAt ?? .16
  const q = shot.focusScale===1 ? 0 : phase(u,at,Math.min(1,at+(shot.focusAt==null ? .32 : .24)))
  const k = scale+q*Math.max(0,zoom-scale)
  const center = (top+end)/2
  const pan = W/2-w*k*(.5+q*(x+rw/2-.5))
  const left = shot.focusScale && w*k>width ? Math.min(x0,Math.max(W-x0-w*k,pan)) : pan
  const upper = center-h*k*(.5+q*(y+rh/2-.5))
  c.save()
  c.beginPath()
  c.rect(x0,top,width,end-top)
  c.clip()
  c.imageSmoothingQuality = 'high'
  c.drawImage(image,left,upper,w*k,h*k)
  if (shot.focus) {
    const appear = first ? .05 : shot.focusAt ?? .1
    c.globalAlpha *= phase(u,appear,appear+.09)
    if (first) c.globalAlpha *= 1-phase(u,at-.06,at)
    c.strokeStyle = ink
    c.lineWidth = 9
    c.strokeRect(left+x*w*k-4,upper+y*h*k-4,rw*w*k+8,rh*h*k+8)
    c.strokeStyle = mint
    c.lineWidth = 5
    c.strokeRect(left+x*w*k-4,upper+y*h*k-4,rw*w*k+8,rh*h*k+8)
  }
  c.restore()
}
// A full UI shot keeps the source aspect ratio and position throughout the shot.
// Only the active control and compact subtitles are drawn over the capture.
function fullScreen(shot,elapsed,caption) {
  const image = document.getElementById(shot.image)
  if (!image.naturalWidth) return
  c.drawImage(image,0,0,W,H)
  const u = Math.min(1,elapsed/(shot.speech || shot.duration))
  // Preview input in the empty field before cutting to the verified result.
  if (shot.typing && u>.13) {
    const {x,y,w,h,text}=shot.typing
    const value=text.slice(0,Math.floor(text.length*phase(u,.2,.91)))
    c.save()
    c.beginPath()
    c.rect(x,y,w,h)
    c.clip()
    c.fillStyle='#fff'
    c.fillRect(x,y,w,h)
    c.fillStyle='#101820'
    c.font='13px Inter'
    c.letterSpacing='0px'
    c.textAlign='left'
    c.textBaseline='middle'
    c.fillText(value,x+1,y+h/2)
    c.fillRect(x+2+Math.round(c.measureText(value).width),y+2,1,h-4)
    c.restore()
  }
  const at = shot.focusAt ?? .1
  if (shot.focus) {
    const first = shot.initialFocus && u<at
    const [x,y,w,h] = first ? shot.initialFocus : shot.focus
    const start = first ? 0 : at
    c.save()
    c.globalAlpha *= phase(u,start,start+.075)
    if (first) c.globalAlpha *= 1-phase(u,at-.05,at)
    const left = Math.round(x*W), top = Math.round(y*H)
    const width = Math.round(w*W), height = Math.round(h*H)
    // Short fields sit between tightly spaced lines. Keep their top edge clear.
    for (const [hue,thickness] of [[T.brand.surface,4],[mint,2]]) {
      c.strokeStyle = hue
      c.lineWidth = thickness
      if (height<=32) {
        const base = top+height-2
        c.beginPath()
        c.moveTo(left,base-6)
        c.lineTo(left,base)
        c.lineTo(left+width,base)
        c.lineTo(left+width,base-6)
        c.stroke()
      } else c.strokeRect(left,top,width,height)
    }
    c.restore()
  }
  function overlay(text,y,limit,weight,color) {
    const span = W*.7
    let size = limit
    for (;size>=22;size-=2) {
      c.font = weight+' '+size+'px '+T.font
      c.letterSpacing = '0px'
      if (c.measureText(text).width <= span) break
    }
    const length = Math.min(span,c.measureText(text).width)
    const h = Math.ceil(limit*1.72)
    c.fillStyle = ink+'ed'
    c.fillRect((W-length)/2-23,y-h/2,length+46,h)
    lines(text,W/2,y,span,'subtitle',1,color,'center',Math.max(22,size))
  }
  if (shot.detail) overlay(shot.detail,H-137,30,400,mint)
  if (caption) overlay(caption.text,H-67,38,400,white)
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
// GSAP rounds tweened seconds to six decimals. Compare cuts and cues at that precision.
const micros = seconds => Math.round(seconds*1e6)
function renderAt(value) {
  t = value
  const now = micros(t)
  const shot = shots.findLast(s=>micros(s.start)<=now) || shots[0]
  const elapsed = Math.max(0,t-shot.start)
  const caption = shot.captions.find(s=>now>=micros(s.start) && now<micros(s.end))
  if (shot.pane) return renderWindows(shot,elapsed,caption)
  if (shot.fullscreen) return fullScreen(shot,elapsed,caption)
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
  ...(shots.some(s=>s.pane) ? [document.fonts.load('400 42px Code','>_')] : []),
  ...[400,600,800].map(w=>document.fonts.load(w+' 44px Inter','Тест AI')),
  ...shots.filter(s=>s.image).map(s=>document.getElementById(s.image).decode())
]).then(()=>renderAt(t))
