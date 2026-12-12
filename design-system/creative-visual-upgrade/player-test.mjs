import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=new URL('../../output/phase62/',import.meta.url)
const b=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:chromium.executablePath()})
try{
 const page=await b.newPage({offline:true,viewport:{width:1540,height:960}})
 const errors=[],logs=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('blob:'))errors.push(r.url())})
 await page.goto(new URL('review/review.html',base).href)
 const ready=async n=>page.waitForFunction(count=>document.querySelectorAll('video').length===count&&[...document.querySelectorAll('video')].every(v=>v.readyState>=2&&!v.seeking),n,{timeout:10000})
 await ready(3)
 for(const scene of ['hero','context','product']){
   await page.click('[data-s="'+scene+'"]');await ready(3)
   await page.click('#play')
   await page.waitForFunction(()=>videos[0].currentTime>.75)
   const result=await page.evaluate(async()=>{
     const drift=[]
     while(playing&&videos[0].currentTime<15.95){
        await new Promise(resolve=>setTimeout(resolve,200))
        drift.push(Math.max(...videos.map(v=>v.currentTime))-Math.min(...videos.map(v=>v.currentTime)))
     }
     return {movie:videos.map(v=>[v.src.split('/').pop(),v.currentTime,v.getVideoPlaybackQuality().totalVideoFrames,v.getVideoPlaybackQuality().droppedVideoFrames,v.muted]),drift:Math.max(...drift)}
   })
   console.log(scene,JSON.stringify(result));logs.push(result)
   assert(result.movie.every((v,i)=>v[1]>15.67&&v[2]>0&&v[4]===(i!==0)))
   await page.evaluate(()=>{stop();seek(9.2)});await ready(3)
   await page.screenshot({path:new URL('qa/page-'+scene+'.jpg',base).pathname,quality:88,type:'jpeg'})
 }
 for(const v of ['rough','a','b','c','d']){
   await page.selectOption('#base',v);await ready(2)
   await page.evaluate(()=>seek(8));await ready(2)
   const pos=await page.evaluate(()=>videos.map(v=>v.currentTime))
   assert(Math.abs(pos[0]-8)<.1&&Math.abs(pos[1]-(v==='rough'?8:43.5))<.1)
   await page.click('#play');await page.waitForFunction(()=>videos[0].currentTime>8.5);await page.click('#play')
   logs.push([v,pos])
 }
 await page.selectOption('#focus','');await ready(3)
 await page.locator('summary').first().click()
 await page.locator('#choices button').nth(1).click()
 await page.reload();await ready(3)
 assert((await page.locator('#saved').textContent()).includes('03 · F'))
 await page.click('[data-s="product"]')
 await page.locator('#choices button').last().click()
 await page.setViewportSize({width:390,height:844})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=390))
 assert.equal(await page.locator('#err').textContent(),'')
 assert.deepEqual(errors,[])
 await fs.writeFile(new URL('qa/playback.json',base),JSON.stringify({browser:b.version(),offline:true,logs,errors},null,2))
}finally{await b.close()}
