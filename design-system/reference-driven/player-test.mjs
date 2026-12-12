import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out=new URL('../../output/phase63/',import.meta.url)
const b=await chromium.launch({chromiumSandbox:true,headless:true,executablePath:chromium.executablePath()})
const log=[]
try{
 for(const [width,height] of [[1440,940],[390,824]]){
  const p=await b.newPage({viewport:{width,height},offline:true})
  const errors=[],cancelled=[]
  p.on('pageerror',err=>errors.push(err.message))
  p.on('requestfailed',r=>{
    const why=r.failure()?.errorText
    if(r.resourceType()==='media' && why==='net::ERR_ABORTED')cancelled.push(why)
    else errors.push({url:r.url(),why})
  })
  await p.goto(new URL('index.html',out).href)
  await p.waitForFunction(()=>document.querySelector('video').readyState>=1)
  const data=await p.evaluate(async()=>{
    await document.fonts.ready
    const v=document.querySelector('video')
    v.muted=true
    await v.play()
    await new Promise(resolve=>v.requestVideoFrameCallback(resolve))
    v.pause()
    v.currentTime=22.3
    await new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}))
    return {mediaError:v.error?.message??null,duration:v.duration,time:v.currentTime,video:[v.videoWidth,v.videoHeight],overflow:document.documentElement.scrollWidth-innerWidth,images:[...document.images].filter(im=>!im.naturalWidth).map(im=>im.src)}
  })
  console.log(width,data,errors)
  await p.screenshot({path:fileURLToPath(new URL('qa/page-'+width+'.jpg',out))})
  log.push({width,data,errors,cancelled})
  assert.equal(data.mediaError,null)
  assert.equal(data.time,22.3)
  assert.equal(data.duration,24)
  assert.equal(data.overflow,0)
  assert.equal(data.images.length+errors.length,0)
  await p.close()
 }
 await writeFile(new URL('qa/page.json',out),JSON.stringify(log,null,2))
}finally{await b.close()}
