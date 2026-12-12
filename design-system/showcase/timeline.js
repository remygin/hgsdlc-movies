// Each shot uses a local design range. The GSAP clock maps edited durations
// to those ranges, including the shared gesture across each adjacent cut.
const marks=[0,6,13,21,30,38,46]
function renderAt(value){
 t=value
 c.imageSmoothingQuality='high'
 if(t<6.45)brandReveal(shots[0])
 if(t>=5.76)group(0,0,1,p(5.76,6.45),()=>atmosphere())
 if(t>=5.97 && t<13.56)heading(shots[1])
 if(t>=12.2 && t<21.07)group(0,0,1,p(12.2,12.76)*(1-p(20.64,21.07)),()=>contextStack(shots[2]))
 if(t>=20.3 && t<30.1)group(0,0,1,p(20.3,20.98)*(1-p(30.02,30.1)),()=>productStage(shots[3]))
 if(t>=30.02 && t<38.67)group(0,0,1,p(30.02,30.1)*(1-p(37.96,38.62)),()=>attemptSequence(shots[4]))
 if(t>=37.57)versionComparison(shots[5])
}
const clock={ get time(){return t},set time(value){renderAt(value)} }
let start=0
shots.forEach(({id,seconds},i)=>{
 tl.addLabel(id,start)
 tl.fromTo(clock,{time:marks[i]},{time:marks[i+1],duration:seconds,ease:'none',immediateRender:false},start)
 start+=seconds
})
renderAt(0)
window.ready=Promise.all([ui.decode(),...[400,600,800].map(w=>document.fonts.load(w+' 90px Inter','Тест AI'))]).then(()=>renderAt(t))
