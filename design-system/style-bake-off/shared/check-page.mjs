import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const base = path.resolve(process.argv[2] || fileURLToPath(new URL('../../../output/style-bake-off/',import.meta.url)));
const browser = await chromium.launch();
const problems = [];
try {
  const page = await browser.newPage({viewport:{width:1366,height:900},offline:true,serviceWorkers:'block'});
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => problems.push(e.message));
  page.on('request', r=>{ if (!r.url().startsWith('file:')) problems.push('external request'); });
  await page.goto(pathToFileURL(path.join(base,'review.html')).href);
  await page.waitForFunction(()=>document.querySelector('video').readyState>=2);
  assert.equal(await page.locator('.script h3').count(),7);
  const title = await page.title();
  const verify = async (position) => page.waitForFunction(t=>{
    const v=document.querySelector('video');
    return !v.seeking && v.readyState>=2 && v.duration===56 && Math.abs(v.currentTime-t)<0.05 && !v.error;
  },position);
  for(const [scene,start,frame] of [['workflow',3,15.5],['context',16,27.8],['ui',29,37.5],['attempts',39,51.8]]) {
    await page.locator('.chapter[data-id='+scene+']').click();
    await verify(start);
    await page.locator('#still').click();
    await verify(frame);
    for(const k of ['b','c','d','quad','a']) {
      await page.locator('.variant[data-key='+k+']').click();
      await verify(frame);
      const url = await page.locator('video').evaluate(v=>v.currentSrc);
      assert(url.endsWith(k==='quad'?'comparison/quad.mp4':'concept-'+k+'.mp4'));
      assert(await page.locator('.frame-link').evaluateAll(async links=>{
        await Promise.all(links.map(a=>a.querySelector('img').decode()));
        return links.every(a=>a.querySelector('img').naturalWidth===1920);
      }));
    }
    for (const link of await page.locator('a').evaluateAll(links=>links.map(a=>a.href))) {
      assert(link.startsWith('file:'));
      await fs.access(fileURLToPath(link));
    }
  }
  await page.locator('#loop').click();
  await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.paused && v.currentTime>39.15 && v.currentTime<40.5});
  await page.locator('video').evaluate(v=>v.currentTime=52.87);
  await page.waitForFunction(()=>{const v=document.querySelector('video');return v.currentTime>=39 && v.currentTime<40.5});
  await page.locator('#loop').click();
  await page.locator('video').evaluate(v=>v.pause());
  for(const width of [1440,1024,768,390,360]){
    await page.setViewportSize({width,height:900});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
    if(width===1440) await page.screenshot({path:'output/style-bake-off/qa/player.jpg',quality:90});
  }
  assert.deepEqual(problems,[]);
  console.log({title,offline:true,checks:'four chapters, keyframes, five sources at each mark, loop, links, 360–1440 px',ok:true});
} finally { await browser.close(); }
