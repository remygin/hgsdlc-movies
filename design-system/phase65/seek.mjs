import {chromium} from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),root=path.resolve(here,'../..')
const dist=path.join(root,'node_modules/hyperframes/dist')
async function load(id){
 const files=(await fs.readdir(dist)).filter(s=>s.startsWith(id+'-')&&s.endsWith('.js'))
 if(files.length!==1)throw Error(id)
 return import(path.join(dist,files[0]))
}
const {bundleWithLocalizedFonts}=await load('bundleWithLocalizedFonts')
const {serveStaticProjectHtml}=await load('staticProjectServer')
const b=await chromium.launch({chromiumSandbox:true,headless:true,executablePath:chromium.executablePath()})
const sha=x=>createHash('sha256').update(x).digest('hex')
const marks=[0,3.5,4.4,7.77,9.3,14.57,15.46,17.8,20.18,21.95,22.37,24.56,25.8,28.9,33.05]
try{
for(const n of process.argv.slice(2)){
 const [k,s]=n.split('-')
 const dir=path.join(here,'composition')
 const server=await serveStaticProjectHtml(dir,await bundleWithLocalizedFonts(dir,undefined,{entryFile:'index.html'}),undefined,[],false)
 const origin=new URL(server.url).origin
 if(new URL(origin).hostname!=='127.0.0.1')throw Error('Local only')
 const page=await b.newPage({viewport:{width:1920,height:1080},serviceWorkers:'block'})
 const errors=[],frames=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin===origin||['data:','blob:'].includes(u.protocol))return r.continue()
   errors.push(u.origin);return r.abort()
 })
 try{
   await page.goto(server.url)
   await page.waitForFunction(()=>window.__playerReady&&!!window.__player?.renderSeek)
   await page.evaluate(async()=>{window.__player.pause();await Promise.all([...document.fonts].map(f=>f.load()));await document.fonts.ready})
   const base=new Map()
   for(const at of [...marks,...marks.toReversed(),...[10,0,3,14,9,12,4,8,2,7,5,11,1,13,6].map(i=>marks[i])]){
     const state=await page.evaluate(async t=>{
        window.__player.renderSeek(t,{exact:true});window.gsap.ticker.tick()
        await window.__hfWaitForSeekCompletion?.({videoFrames:false,timeoutMs:1500})
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        return [...document.querySelectorAll('main div,main span')].map(e=>{let s=getComputedStyle(e);return [s.transform,s.opacity,s.visibility]})
     },at)
     const rgb=await sharp(await page.screenshot({type:'png'})).removeAlpha().raw().toBuffer(),geometry=sha(JSON.stringify(state))
     if(!base.has(at))base.set(at,{rgb,geometry})
     const ref=base.get(at)
     let delta=0,above=0
     if(!ref.rgb.equals(rgb))for(let i=0;i<rgb.length;i+=3){
         const d=Math.max(...[0,1,2].map(j=>Math.abs(ref.rgb[i+j]-rgb[i+j])))
         if(d>2)above++
         delta=Math.max(delta,d)
     }
     if(above>64){
       for(const [suffix,buf] of [['forward',ref.rgb],['return',rgb],['delta',Buffer.from(rgb.map((v,i)=>Math.min(255,Math.abs(v-ref.rgb[i])*4)))]])
         await sharp(buf,{raw:{width:1920,height:1080,channels:3}}).resize(960).png().toFile(path.join(root,'output/phase65/qa/',n+at+suffix+'.png'))
     }
     if(ref.geometry!==geometry||above>64||delta>40)errors.push({at,above,delta,geometry:ref.geometry===geometry})
     frames.push({state,at,above,delta,geometry,hash:sha(rgb)})
   }
   await fs.writeFile(path.join(root,'output/phase65/qa/seek-'+n+'.json'),JSON.stringify({name:n,chrome:b.version(),frames,errors,scene:sha(await fs.readFile(path.join(dir,"scene.js"))),source:sha(await fs.readFile(path.join(dir,'index.html')))},null,2))
   console.log(n,errors)
   if(errors.length)process.exitCode=1
 } finally {await page.close();await server.close()}
}
}finally{await b.close()}
