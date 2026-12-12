import {chromium} from 'playwright'
import {writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=new URL('../../output/phase7/',import.meta.url)
const b=await chromium.launch({chromiumSandbox:true,headless:true,executablePath:chromium.executablePath()})
try{
 const page=await b.newPage({viewport:{width:1440,height:940},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())})
 await page.goto(new URL('index.html',import.meta.url).href)
 const details=await page.evaluate(()=>new Promise((resolve,reject)=>{
   const v=document.querySelector('video')
   if(v.error)return reject(Error(v.error.message))
   const played=[]
   v.addEventListener('timeupdate',()=>played.push(v.currentTime))
   v.onended=()=>resolve({duration:v.duration,rate:v.playbackRate,quality:{total:v.getVideoPlaybackQuality().totalVideoFrames,dropped:v.getVideoPlaybackQuality().droppedVideoFrames},updates:played.length})
   v.onerror=()=>reject(Error(v.error.message))
   v.play().catch(reject)
 }))
 const buttons=page.locator('button')
 const jumps=[]
 for(const width of [1440,390]){
   await page.setViewportSize({width,height:900})
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   for(const i of [3,0,4,1,5,2]){
     await buttons.nth(i).click()
     await page.waitForFunction(i=>{
       const el=document.querySelectorAll('button')[i],v=document.querySelector('video')
       return el.hasAttribute('aria-current')&&!v.seeking&&Math.abs(v.currentTime-Number(el.dataset.start))<1
     },i,{timeout:2500})
     jumps.push([width,i])
   }
 }
 assert.equal(details.duration,46);assert.equal(details.rate,1);assert.deepEqual(errors,[])
 const sha=createHash('sha256').update(await readFile(new URL('showcase.mp4',dir))).digest('hex')
 const result={sha,details,errors,jumps}
 await writeFile(new URL('qa/player.json',dir),JSON.stringify(result,null,2))
 console.log(result)
}finally{await b.close()}
