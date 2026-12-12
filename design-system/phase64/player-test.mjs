import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,readFile} from 'node:fs/promises'
const out=new URL('../../output/phase64/',import.meta.url)
const b=await chromium.launch({chromiumSandbox:true,executablePath:chromium.executablePath()})
const probes=[]
try{
 for(const width of [390,1440]){
   const page=await b.newPage({viewport:{width,height:900},offline:true,serviceWorkers:'block'})
   const errors=[]
   page.on('pageerror',err=>errors.push(err.message))
   await page.goto(new URL('index.html',out).href)
   await page.waitForFunction(()=>document.querySelector('video').readyState>=1)
   const paragraphs=await page.locator('section p').allTextContents()
   const beats=JSON.parse(await readFile(new URL('../../.local/narrative/E02/v6.4/beats.json',out))).beats
   assert.deepEqual(paragraphs,beats.flatMap(b=>b.narration.split('\n\n')))
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await page.screenshot({path:new URL('qa/page-'+width+'.jpg',out).pathname})
   const targets=[]
   for(const cue of await page.locator('nav button').all()){
     const start=Number(await cue.getAttribute('data-t'))
     await cue.click()
     await page.waitForFunction(t=>{const v=document.querySelector('video');return !v.seeking&&!v.paused&&v.currentTime>t+.05&&v.currentTime<t+1.5},start)
     targets.push(start)
   }
   await page.waitForFunction(()=>document.querySelector('video').ended)
   assert.deepEqual(errors,[])
   probes.push({width,targets,paragraphs:paragraphs.length,errors,ended:true})
   await page.close()
 }
 await writeFile(new URL('qa/player.json',out),JSON.stringify(probes,null,2))
 console.log(probes)
}finally{await b.close()}
