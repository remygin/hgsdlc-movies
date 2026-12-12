import {chromium} from 'playwright'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
const out=fileURLToPath(new URL('../../output/phase63/',import.meta.url))
const b=await chromium.launch({chromiumSandbox:true,headless:true,executablePath:chromium.executablePath()})
try{
const p=await b.newPage({viewport:{width:1920,height:1080}})
p.on('pageerror',console.error)
await p.goto(new URL('./composition/index.html',import.meta.url).href)
await p.evaluate(()=>window.ready)
let arr=[]
for(const t of [1.9,3.8,5.68,7.63,9.98,11.99,13.7,14.98,16.25,18.3,20.56,23.25]){
 await p.evaluate(t=>{window.__timelines.example.totalTime(t,true)},t)
 let input=await sharp(await p.screenshot()).resize(510).toBuffer()
 arr.push({input,top:Math.floor(arr.length/3)*290,left:arr.length%3*513})
}
await sharp({create:{width:1536,height:1157,channels:3,background:'#252137'}}).composite(arr).jpeg({quality:92}).toFile(out+'look.jpg')
}finally{await b.close()}
