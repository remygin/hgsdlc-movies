// Test the compiled HF runtime, in both directions and in a third mixed order.
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url))
const root=path.resolve(here,'../..'),dir=path.join(here,'composition')
const sha=x=>createHash('sha256').update(x).digest('hex')
const dist=path.join(root,'node_modules/hyperframes/dist')
async function load(id){
 const files=(await fs.readdir(dist)).filter(s=>s.startsWith(id+'-')&&s.endsWith('.js'))
 if(files.length!==1)throw Error(id)
 return import(path.join(dist,files[0]))
}
const {bundleWithLocalizedFonts}=await load('bundleWithLocalizedFonts')
const {serveStaticProjectHtml}=await load('staticProjectServer')
const server=await serveStaticProjectHtml(dir,await bundleWithLocalizedFonts(dir,undefined,{entryFile:'index.html'}),undefined,[],false)
const origin=new URL(server.url).origin
if(new URL(origin).hostname!=='127.0.0.1')throw Error('Local only')
const b=await chromium.launch({chromiumSandbox:true,headless:true,executablePath:chromium.executablePath()})
const errors=[],samples=[],urls=new Set()
try{
 const page=await b.newPage({viewport:{width:1920,height:1080},serviceWorkers:'block'})
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin===origin||['data:','blob:'].includes(u.protocol)){
     urls.add(u.pathname);return r.continue()
   }
   errors.push(u.origin);return r.abort()
 })
 await page.goto(server.url)
 await page.waitForFunction(()=>window.__playerReady&&!!window.__player?.renderSeek)
 const info=await page.evaluate(async()=>{
   window.__player.pause();await window.ready
   await Promise.all([...document.fonts].map(f=>f.load()));await document.fonts.ready
   const c=document.querySelector('canvas').getContext('2d')
   const sizes=[]
   for(const [str,size,weight,space,max] of [
     ['Платформа выбирает следующий шаг.',72,600,-.04,1510],
     ['Сравниваем на одних и тех же задачах.',71,800,-.048,1536],
     ['Какую спецификацию получит разработчик?',72,600,-.04,1536],
     ['Добавьте ожидаемый ответ на неверные данные',44,400,0,1536],
     ['Узел проверки спецификации',92,800,-.048,1536],
     ['Ссылка на spec.md',48,600,-.015,538]
   ]){
     c.font=weight+' '+size+'px Inter';c.letterSpacing=size*space+'px'
     const width=c.measureText(str).width
     sizes.push({str,size,width,max})
   }
   const tl=window.__timelines.academy
   return {sizes,labels:tl.labels,duration:tl.duration(),fonts:[...document.fonts].map(f=>[f.family,f.weight,f.status])}
 })
 if(info.sizes.some(a=>a.width>a.max)||info.fonts.length<6||info.fonts.some(f=>f[2]!=='loaded'))errors.push('type')
 const marks=[...new Set([0,1.8,4,7.27,10.8,15.2,18.3,22.2,24.8,27.8,32.4,34.1,36.4,41,44,info.duration-1/30,
   ...Object.values(info.labels).slice(1).flatMap(t=>[t-.3,t-1/30,t,t+1/30,t+.4])])].sort((a,b)=>a-b)
 const base=new Map()
 for(const at of [...marks,...marks.toReversed(),...marks.toSorted((a,b)=>Math.cos(a*17)-Math.cos(b*17))]){
   const hash=await page.evaluate(async t=>{
      window.__player.renderSeek(t,{exact:true});window.gsap.ticker.tick()
      await window.__hfWaitForSeekCompletion?.({videoFrames:false,timeoutMs:1500})
      const c=document.querySelector('canvas').getContext('2d')
      const data=c.getImageData(0,0,1920,1080).data
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
   },at)
   if(!base.has(at))base.set(at,hash)
   if(base.get(at)!==hash)errors.push({at,hash,base:base.get(at)})
   samples.push({at,hash})
 }
 if(new Set(base.values()).size<marks.length*.85)errors.push('unexpected frozen frames')
 const result={chrome:b.version(),scene:sha(await fs.readFile(path.join(dir,'scene.js'))),info,urls:[...urls],samples,errors}
 await fs.writeFile(path.join(root,'output/phase7/qa/seek.json'),JSON.stringify(result,null,2))
 console.log(info,marks.length,samples.length,errors.slice(0,4))
 if(errors.length)process.exitCode=1
}finally{await b.close();await server.close()}
