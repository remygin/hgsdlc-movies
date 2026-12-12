// Canvas in buildScene. Anchors [x, y, ready] share the objects' coordinate space.
// draw, pulse and opacity are absolute phases, independent of the last seek.
function connection(source, target, draw, {
  hue = aqua, bend = 0, pulse = 0, opacity = 1, arrow = false
} = {}) {
  const [x,y,fromReady] = source, [u,v,toReady] = target
  if (!(fromReady && toReady && draw > 0 && opacity > 0)) return
  const end = Math.min(1,draw)
  const point = q => [x+(u-x)*q, y+(v-y)*smooth(q)+bend*Math.sin(Math.PI*q)]
  const tip = point(end)
  c.save()
  const alpha = c.globalAlpha * Math.min(opacity,1)
  c.globalCompositeOperation = 'lighter'
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(x,y)
  const steps = Math.ceil(64*end)
  for (let i=1;i<=steps;i++) c.lineTo(...point(end*i/steps))
  // Glow and core reuse precisely the same revealed portion of the path.
  c.strokeStyle = hue
  for (const [width,gain] of [[24,.035],[12,.08],[5,.20],[2.5,.78]]) {
    c.globalAlpha = alpha*gain
    c.lineWidth = width
    c.stroke()
  }
  c.globalAlpha = alpha
  if (arrow && Math.hypot(tip[0]-x,tip[1]-y)>26) {
    const prev = point(Math.max(0,end-.01))
    c.save()
    c.translate(...tip)
    c.rotate(Math.atan2(tip[1]-prev[1],tip[0]-prev[0]))
    c.beginPath()
    c.moveTo(-20,-10); c.lineTo(0,0); c.lineTo(-20,10); c.lineTo(-15,0)
    c.fillStyle = white
    c.fill()
    c.restore()
  }
  if (end===1 && pulse>0 && pulse<1)
    spark(...point(pulse),62,hue,Math.sin(Math.PI*pulse))
  c.restore()
}
