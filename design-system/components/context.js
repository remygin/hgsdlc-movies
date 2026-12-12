// Two cut-glass planes. Their common local frame also carries the editor.
function planePose(i){
 const enter=s(12.2,13.94),open=s(13.46,15.28),close=s(19.74,21.04)
 const angle=.62+.17*sin(t*.82)
 const h=(i?1:-1)*(26+138*open)*(1-close)
 const x=mix(2260,1310,enter),y=533+14*sin(t*1.23)+h
 const k=1+.64*(1-enter)-.066*open
 return [mix(k*cos(angle),1,close),mix(.5*k*sin(angle),0,close),
   mix(-k*sin(angle),0,close),mix(.5*k*cos(angle),1,close),
   mix(x,960,close),mix(y,540,close)]
}
function glassLayer(i,on){
 const hue=i?lilac:ice
 const a=[[-282,-248],[254,-248],[310,-192],[310,224],[286,248],[-256,248],[-310,194],[-310,-220],[-282,-248]]
 c.save();c.transform(...planePose(i))
 for(let j=40;j>=0;j-=4){
   const b=a.map(([x,y])=>[x+j*.46,y+j*.74])
   path(b,hue+(j%16?'26':'85'),2,gradient(-300,-100,280,220,[ink,T.brand.surface,ink,T.brand.deep]))
 }
 path(a,hue,3,gradient(-230,-233,310,248,[hue+'88',ink+'8a',hue+'40']))
 group(0,0,1,.4+.45*on,()=>{
   for(let j=-10;j<=10;j++){
     for(const side of [-1,1]){
       let y=j*17
       const x=side*(130+(j%3)*7)
       const end=side*(250+hash(j*side)*40)
       const dy=24*Math.sign(j)
       path([[x,y*.61],[x+side*42,y*.61],[end-side*32,y+dy],[end,y+dy]],hue+'aa',1.5)
       dot(end,y+dy,3,hue)
       if(j%3===0)dot(mix(x,x+side*42,(t*.7+hash(j))%1),y*.61,3,white)
     }
   }
   for(let j=0;j<4;j++)path(a.map(([x,y])=>[x*(.96-j*.02),y*(.96-j*.02)]),hue+'66',1)
 })
 const plate=[[-128,-123],[98,-123],[128,-93],[128,123],[-128,123],[-128,-123]]
 path(plate,hue,3,gradient(-140,-132,118,144,[hue,ink,T.brand.surface]))
 // Engraved document and chain-link glyphs distinguish the two resources.
 if(!i){
   for(let j=0;j<5;j++)path([[-73,-62+30*j],[j===4?15:73,-62+30*j]],white,10)
 }else{
   for(const dx of [-41,41]){
     c.beginPath();c.roundRect(dx-60,-38,120,76,38);c.strokeStyle=white;c.lineWidth=12;c.stroke()
   }
   path([[-35,0],[35,0]],white,12)
 }
 flare(0,0,285,hue,.23*on)
 c.restore()
 const m=planePose(i)
 spark(m[4]-310*m[0]+106*m[2],m[5]-310*m[1]+106*m[3],98,hue,.2+.42*on)
}
function contextStack({title,layers,note}){
 const open=s(13.46,15.28)*(1-s(19.74,21.04))
 const close=s(19.74,21.04)
 const a=p(14.86,15.52),b=p(16.34,17)
 flare(1310,574,690,aqua,.18)
 glassLayer(1,b)
 const m=planePose(1)
 group(m[4],m[5],1,open,()=>{
   for(let j=0;j<99;j++){
     const x=470*(hash(j)-.5),y=-((hash(j+301)+t*.29)%1)*321
     path([[x,y],[x,y+11+hash(j)*39]],aqua+'40',1.3)
     dot(x,y,hash(j+8)*2,ice)
   }
   flare(0,-150,272,aqua,.25)
 })
 glassLayer(0,a)
 group(204,0,1,1-close,()=>{
   rise(note,0,212,37,13.29,muted,400,'left')
   title.forEach((line,i)=>rise(line,0,343+i*112,111,13.44+i*.16,white,800,'left'))
   for(const i of [0,1]){
     const v=i?b:a, y=637+i*126, color=i?lilac:ice
     const M=planePose(i)
     const ex=M[4]-M[0]*310+M[2]*106-204,ey=M[5]-M[1]*310+M[3]*106
     group(0,0,1,v*(1-p(19.55,19.94)),()=>{
       text(layers[i],0,y,'term',color)
       path([[0,y+42],[538,y+42],[ex,ey]],color+'98',2)
       spark(ex,ey,53,color)
     })
   }
 })
}
