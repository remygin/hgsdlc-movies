/** Read-only screen test. On macOS request escalated permission for this command. */
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
assert.equal(process.argv.length,3,'Usage: node tools/episode/study-page/check.mjs DIR')
const dir=resolve(process.argv[2])
const output=resolve(dir,'study/page-assets/qa')
const html=resolve(dir,'index.html')
const canon=JSON.parse(await readFile(resolve(dir,'beats.json'),'utf8'))
const shots=JSON.parse(await readFile(resolve(dir,'study/shots.json'),'utf8'))
const sha=async name=>createHash('sha256').update(await readFile(name)).digest('hex')
const meta={html:await sha(html),video:await sha(resolve(dir,'study/animatic.mp4')),layout:[],errors:[],jumps:[]}
assert(shots.length>0,'Expected at least one shot')
await mkdir(output,{recursive:true})
const art=new Set(await readdir(resolve(dir,'style-studies')).catch(err=>{
  if(err.code==='ENOENT')return []
  throw err
}))
const expectedGallery=shots.filter(s=>art.has(s.id+'.jpg')).length
const browser=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:chromium.executablePath()})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
  page.setDefaultTimeout(5000)
  page.on('pageerror',err=>meta.errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')meta.errors.push(msg.text())})
  page.on('request',req=>{if(!req.url().startsWith('file:'))meta.errors.push(req.url())})
  await page.goto(pathToFileURL(html).href)
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForFunction(()=>document.querySelector('video')?.readyState>0)
  const media=await page.evaluate(()=>{const v=document.querySelector('video');return {duration:v.duration,images:[...document.images].filter(el=>el.hasAttribute("src")&&el.naturalWidth===0).length}})
  meta.media=media
  assert.equal(media.images,0)
  assert(Math.abs(media.duration-shots.at(-1).end)<.3)
  const words=await page.locator('#speech section').evaluateAll(nodes=>nodes.map(el=>[...el.querySelectorAll('p')].map(p=>p.textContent).join(' ').replace(/\s+/gu,' ').trim()))
  assert.deepEqual(words,canon.beats.map(beat=>beat.narration.replace(/\s+/gu,' ').trim()))
  assert.equal(await page.locator('#board .card').count(),shots.length)
  for(const [width,height] of [[1440,900],[1280,720],[1280,832],[1024,768],[1920,1080],[390,844],[375,667],[320,568],[844,390],[768,1024]]){
    await page.setViewportSize({width,height})
    const sample=await page.evaluate(()=>{
      const box=sel=>document.querySelector(sel).getBoundingClientRect()
      const v=box('video'),wrap=box('.reel'),tabs=box('#tabs'),text=box('#speech')
      return {width:innerWidth,height:innerHeight,x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight,media:[Math.round(v.width),Math.round(v.height)],box:[Math.round(wrap.width),Math.round(wrap.height)],clipped:Math.round(v.bottom-wrap.bottom),panel:Math.round(text.height),tabs:Math.round(tabs.right-document.querySelector('#tabs button:last-child').getBoundingClientRect().right)}
    })
    meta.layout.push(sample)
    if([1440,1280,390,375,844].includes(width))await page.screenshot({path:resolve(output,width+'x'+height+'.jpg'),quality:83})
  }
  console.log(meta.layout)
  for(const [width,height] of [[1440,900],[390,844]]){
    await page.setViewportSize({width,height})
    const chapters=page.locator('#chapters button')
    assert.equal(await chapters.count(),canon.beats.length)
    const order=canon.beats.map((_,i)=>i%2===0 ? Math.floor(i/2) : canon.beats.length-1-Math.floor(i/2))
    for(const i of order){
      const button=chapters.nth(i),sid=await button.getAttribute('data-go')
      const shot=shots.find(s=>s.id===sid)
      await button.click()
      await page.waitForFunction(s=>{
        const video=document.querySelector('video')
        return document.querySelector('#chapters [aria-current]')?.dataset.beat===s.beat&&
          document.querySelector('#speech .focus')?.dataset.current===s.id&&
          !video.seeking&&!video.paused&&Math.abs(video.currentTime-s.start)<1.5
      },shot)
      meta.jumps.push([width,sid])
    }
    await page.locator('[data-show=board]').click()
    await page.locator('.card.focus .still').click()
    await page.locator('#zoom[open] img').waitFor()
    await page.keyboard.press('Escape')
    if(!await page.locator('.card.focus details[open]').count())await page.locator('.card.focus summary').click()
    await page.locator('.card.focus dl').waitFor()
    await page.screenshot({path:resolve(output,width+'-board.jpg'),quality:86})
    await page.locator('.card.focus summary').click()
    await page.locator('.context label').click()
    assert(await page.locator('#follow').isChecked())
    await page.locator('[data-show=issues]').click()
    if(await page.locator('#issues .jump:visible').count())await page.locator('#issues .jump:visible').first().click()
    await page.locator('[data-show=gates]').click()
    assert.equal(await page.locator('#gates .gate').count(),3)
    await page.locator('#gates .gate a[data-doc="brief.md"]').click()
    await page.locator('#reader[open] .paper').waitFor()
    await page.locator('#back').click()
    await page.locator('#view .index').waitFor()
    await page.screenshot({path:resolve(output,width+'-documents.jpg'),quality:86})
    const names=await page.locator('#view .index a[data-doc]').evaluateAll(nodes=>nodes.map(el=>el.dataset.doc))
    for(const [index,name] of names.entries()){
      await page.locator('#view .index a[data-doc]').nth(index).click()
      await page.locator('#reader[open] .paper').waitFor()
      assert.equal(await page.locator('#view').evaluate(el=>el.scrollWidth-el.clientWidth),0)
      if(name==='visual-direction.md'){
        const keys=await page.locator('#view .filmstrip img').count()
        assert.equal(keys,expectedGallery)
        await page.locator('#view .filmstrip img').evaluateAll(nodes=>Promise.all(nodes.map(el=>el.decode())))
        await page.screenshot({path:resolve(output,width+'-art.jpg'),quality:86})
      }
      if(name==='shot-storyboard.md')await page.locator('#view .inline-frame').evaluateAll(nodes=>Promise.all(nodes.map(el=>{el.loading='eager';return el.decode()})))
      await page.locator('#back').click()
    }
    await page.keyboard.press('Escape')
    await page.locator('[data-show=speech]').click()
    assert(await page.evaluate(()=>!document.querySelector('video').paused))
    await page.locator('#speech .line .jump').last().click()
    await page.waitForFunction(s=>document.querySelector('#speech .focus')?.dataset.current===s.id&&!document.querySelector('video').seeking,shots.at(-1))
    await page.evaluate(()=>document.querySelector('video').pause())
  }
  for(const row of meta.layout)assert(row.x===0 && row.clipped<2 && row.tabs>=0 &&row.panel>=90)
  assert.deepEqual(meta.errors,[])
  await writeFile(resolve(output,'check.json'),JSON.stringify(meta,null,2))
  console.log('Offline HTML, playback, chapters, text, shot and document navigation OK',meta.media,meta.jumps.length)
}finally{await browser.close()}
