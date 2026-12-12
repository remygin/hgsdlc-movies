// Source geometry in CSS pixels, DPR=2. All masks are outside the focal rect.
function productStage({graph,focus,caption,title,lines}){
 const [gx,gy,gw,gh]=graph,[fx,fy,fw,fh]=focus
 const appear=s(20.3,21.83),zoom=s(22.84,24.34),isolate=s(25.57,26.86)
 const exit=s(29.24,30.08)
 const width=mix(mix(620,1300,appear),1460,zoom)
 const height=mix(mix(496,812.5,appear),850,zoom)
 const A=mix(width,fw*3.09+108,isolate),B=mix(height,fh*3.09+105,isolate)
 const x=mix(mix(960,1239,isolate),960,exit),y=mix(mix(488,478,isolate),540,exit)
 const scale=mix(mix(width/1440,Math.min(width/gw,height/gh),zoom),3.09,isolate)
 const cx=mix(mix(720,gx,zoom),fx+fw/2,isolate),cy=mix(mix(450,gy,zoom),fy+fh/2,isolate)
 const m=planePose(0),frameW=mix(A,27,exit),frameH=mix(B,361,exit)
 c.save()
 c.transform(...m);c.translate(x-960,y-540)
 c.beginPath();c.roundRect(-frameW/2,-frameH/2,frameW,frameH,Math.min(23,frameW/2))
 c.shadowColor='#000d';c.shadowBlur=56;c.shadowOffsetY=25;c.fillStyle=ink;c.fill()
 c.shadowBlur=0;c.shadowOffsetY=0;c.strokeStyle=ice;c.lineWidth=3;c.stroke();c.clip()
 c.scale(scale,scale);c.translate(-cx,-cy)
 c.drawImage(ui,0,0,1440,900)
 const light=p(24.28,24.98)*(1-p(26.65,27.28))
 if(light){
   c.fillStyle='rgba(0,14,17,'+light*.61+')'
   c.beginPath();c.rect(0,0,1440,900);c.roundRect(fx-6,fy-6,fw+12,fh+12,9);c.fill('evenodd')
   c.lineWidth=2;c.strokeStyle='rgba(0,255,225,'+light+')';c.stroke()
 }
 c.restore()
 group(0,0,1,p(21.57,22.07)*(1-p(25.44,25.9)),()=>text(caption,960,952,'label',muted,'center'))
 group(0,0,1,1-p(29.04,29.59),()=>{
   title.forEach((line,i)=>rise(line,196,358+89*i,81,26.28+i*.1,i?lilac:white,800,'left'))
   lines.forEach((line,i)=>rise(line,196,694+i*57,42,26.73+i*.1,white,400,'left'))
   const draw=p(26.67,27.12)
   path([[200,563],[200+493*draw,563]],ice,2)
   spark(200+493*draw,563,49,aqua,draw)
 })
}
