// Coordinates in 1920 × 1080. All component times below are local design seconds.
const state = key => T.brand[T.state[key]]
const out = (a,b) => 1-(1-u(a,b))**4
function typeStyle(key){
 const [size,weight,space]=T.styles[key]
 c.font=weight+' '+size+'px '+T.font
 c.letterSpacing=size*space+'px'
 return {size,weight,space}
}
function text(str,x,y,style,color=white,align='left'){
 const {size,weight,space}=typeStyle(style)
 label(str,x,y,size,color,weight,align,space)
}
function path(points,color,width=1,fill=null){
 c.beginPath()
 points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
}
function gradient(x,y,X,Y,colors){
 const g=c.createLinearGradient(x,y,X,Y)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
 return g
}
function atmosphere(strength=1){
 c.fillStyle=ink;c.fillRect(0,0,W,H)
 flare(250+100*sin(t*.4),520,1090,T.brand.surface,.44*strength)
 flare(1680,440+90*cos(.67*t),960,T.brand.deep,.45*strength)
}
function brandReveal({sub}){
 field(.25)
 group(960,540,1+.52*(1-s(0,1.42)),1,()=>{
   c.translate(-960,-540)
   infinity(s(1.08,2.14),1,s(5.24,6.25))
 })
 signature('Human Guided SDLC',1.8,sub,2.53,1-p(5.16,5.75))
}
// Canvas adaptation of HF Registry bottom-up-letters, word/letter split and
// staggered travel under one baseline mask. See catalog.md for provenance.
function kineticLine(str,x,y,style,start,color,letters=false){
 const {size,weight,space}=typeStyle(style)
 const parts=letters?Array.from(str):str.split(/(\s+)/)
 const lag=letters?.025:T.motion.wordGap
 const travel=1.28*size
 c.save();c.beginPath();c.rect(x-14,y-size*.72,W,size*1.36);c.clip()
 let prefix='',i=0
 for(const part of parts){
   if(part.trim()){
     const a=start+i++*lag, progress=out(a,a+T.motion.rise)
     label(part,x+c.measureText(prefix).width,y+travel*(1-progress),size,color,weight,'left',space)
   }
   prefix+=part
 }
 c.restore()
}
function heading({title,lines}){
 const pull=s(7.23,8.48),exit=s(12.12,13.55)
 const x=mix(960,220,pull),y=mix(508,333,pull)
 const k=1.18-.38*pull
 typeStyle('display')
 const length=c.measureText(title).width
 group(x-970*exit,y,k,1-p(12.21,12.95),()=>{
   const left=-length/2*(1-pull)
   kineticLine(title,left,0,'display',6.03,ramp(left,left+length,true),true)
 })
 group(218-770*exit,0,1,1-p(12.25,12.95),()=>{
   kineticLine(lines[0],0,538,'phrase',8.17,white)
   kineticLine(lines[1],0,644,'phrase',9.39,white)
   const f=p(8.35,9.12),g=p(9.49,10.25)
   for(const [v,z,word] of [[f,590,lines[0]],[g,698,lines[1]]]){
     typeStyle('phrase')
     const end=c.measureText(word.split(' ')[0]).width*v
     path([[0,z],[end,z]],z===590?ice:lilac,3)
     if(v<1)spark(end,z,39,ice,sin(v*pi))
   }
 })
 // The baseline becomes a fan of fine strands on the right edge.
 const bend=s(6.32,8.75)
 band((h,v)=>[W*h, mix(655,950,bend)-bend*640*h**7+
       v*(8+118*bend*h**4)*cos(5*h+t*.49)+22*sin(4*h+t)],
       ramp(0,W),.5*(1-p(12.62,13.56)),.52,25)
}
