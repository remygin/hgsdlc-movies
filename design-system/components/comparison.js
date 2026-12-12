// A paired categorical comparison. Equal path lengths, no quantitative axis.
function versionComparison({title,note,versions,tasks,criterion}){
 const travel=s(37.87,39.43)
 const settle=s(42,43.32)
 const center=543-29*settle
 const span=608+24*settle
 // Parallel fibres split by task, independently of any result or score.
 for(const side of [-1,1]){
   const hue=side<0?ice:lime
   const x=960+side*span
   const spread=96*travel
   for(let j=0;j<tasks.length;j++){
     const lane=j-(tasks.length-1)/2,y=center+lane*112
     const f=p(38.05+j*.56,39.98+j*.56)
     const at=(h,v)=>{
       const q=h*f
       return [960+side*(295+q*(span-295)),center+lane*112*(1-smooth(q))+
        (spread*.4)*sin(pi*q)*(lane+v*.5)+v*14*sin(q*pi*2+t)]
     }
     band(at,hue,.66*f,.55,22)
     const flow=(t*.51+j*.31)%1
     spark(...at(flow,0),34,hue,.62*f*sin(pi*flow))
     const [sx,sy]=at(1,0)
     spark(sx,sy,62,hue,f*(1-settle*.6))
     if(side<0){
       group(960,y,1-.085*(1-f),out(37.99+j*.56,38.53+j*.56),()=>{
         text(tasks[j],0,0,'term',white,'center')
       })
     }
   }
   group(x,center,travel,travel,()=>{
     const size=63
     for(let j=7;j>=0;j--){
       const y=j*11
       path([[-size,y],[0,y-35],[size,y],[0,y+35],[-size,y]],hue,2,
        gradient(-size,y-34,size,y+31,j?[T.brand.surface,ink,hue+'90']:[white,hue,T.brand.surface]))
     }
     flare(0,0,186,hue,.22)
   })
   group(x,center-151,1,p(39.19,39.7),()=>label(versions[side<0?0:1],0,0,47,hue,600))
 }
 rise(title,960,185,83,38.57,white,800)
 rise(note,960,274,35,38.97,muted,400)
 group(960,845,.88+.12*settle,settle,()=>{
   label(criterion,0,0,71,ramp(-560,560,true),800)
 })
}
