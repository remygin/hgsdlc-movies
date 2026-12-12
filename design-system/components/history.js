function artifact(file,index,accent,fold){
 const edge=[[ -148,-187],[81,-187],[148,-120],[148,187],[-148,187],[-148,-187]]
 for(let i=8;i>0;i--){
   path(edge.map(([x,y])=>[x-i*3,y+i*2]),accent+'70',1.8,T.brand.surface)
 }
 const colors=index?[T.brand.glass[0],T.brand.glass[1],T.brand.glass[2]]:['#d8fcff',ice,blue]
 path(edge,white,2,gradient(-150,-180,112,171,colors))
 path([[81,-187],[81,-120],[148,-120]],ink+'90',2,ink+'55')
 label(file,-117,-89,46,ink,800,'left')
 for(let j=0;j<6;j++){
   c.fillStyle=j>3&&index?ink:ink+'ba'
   c.fillRect(-114,-18+26*j,[195,223,142,0,184,108][j]*fold,9)
 }
 if(index)path([[-113,145],[70,145]],ink,8)
}
function attemptSequence({title,note,file,labels,action,comment,result}){
 const pull=s(30.79,32.28),send=s(33.18,35.08),exit=s(37.19,38.67)
 const a=960-465*pull-620*exit,b=960+465*pull+620*exit
 const y=542,theta=.12*sin(pull*pi)
 const scale=1.04-.17*pull
 group(0,0,1,1-p(37.16,37.85),()=>{
   rise(note,960,152,36,30.77,lilac)
   rise(title,960,240,76,30.94,white,800)
   rise(labels[0],495,814,52,32.03,ice,800)
   rise(labels[1],1425,814,52,35.02,lilac,800)
   rise(result,1425,886,37,35.18,muted,400)
   rise(action,495,886,37,32.45,state('rework'),400)
 })
 const travel=p(33.18,35.14)
 const at=(f,v)=>{
   const q=f*travel
   return [mix(a,b,q),y+11*sin(2*pi*q)-26*sin(pi*q)**2+v*(18+24*sin(4*pi*q+t))*(1-exit)]
 }
 band(at,ramp(a,b),.56*travel,.64,28)
 const [x2,y2]=at(1,0)
 spark(x2,y2,124,aqua,sin(travel*pi))
 group(a,y,scale,1,()=>{
   c.scale(.09+.91*out(30.04,30.64),1)
   artifact(file,0,state('active'),1)
 },theta-.34*exit)
 if(travel>0){
   const z=.87*out(33.18,34.06)
   group(x2,y2,z,p(33.27,33.62),()=>artifact(file,1,lilac,send),-.32*sin(travel*pi)+.34*exit)
 }
 group(0,0,1,p(31.63,32.05)*(1-p(33.63,33.99)),()=>{
   const words=comment.split(' '),half=Math.ceil(words.length/2)
   label('«'+words.slice(0,half).join(' '),1289,461,51,white,600)
   label(words.slice(half).join(' ')+'»',1289,526,51,lilac,600)
 })
}
