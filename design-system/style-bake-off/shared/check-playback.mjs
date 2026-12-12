import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=new URL('../../../output/style-bake-off/',import.meta.url);
const browser=await chromium.launch();
try {
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}});
  await page.goto(new URL('review.html',root).href);
  const files=['concept-a.mp4','concept-b.mp4','concept-c.mp4','concept-d.mp4','comparison/quad.mp4'];
  const results=await page.evaluate(async list=>{
    document.body.replaceChildren();
    document.body.style.cssText='display:grid;grid-template-columns:repeat(3,1fr)';
    return Promise.all(list.map(async file=>{
      const v=document.createElement('video');
      v.src=file;
      v.muted=true;
      document.body.append(v);
      const ended=new Promise((resolve,reject)=>{
        v.onended=resolve;
        v.onerror=()=>reject(Error(file));
        setTimeout(()=>reject(Error('timeout '+file)),82000);
      });
      await v.play();
      await ended;
      const q=v.getVideoPlaybackQuality();
      return {file,time:v.currentTime,rate:v.playbackRate,ended:v.ended,total:q.totalVideoFrames,dropped:q.droppedVideoFrames};
    }));
  },files);
  for(const entry of results){
    assert(entry.ended && entry.time===56 && entry.rate===1 && entry.total>0);
    entry.sha256=createHash('sha256').update(await fs.readFile(new URL(entry.file,root))).digest('hex');
  }
  console.log(results);
  await fs.writeFile(path.join(fileURLToPath(root),'qa/playback.json'),JSON.stringify({browser:browser.version(),offline:true,muted:true,parallel:true,results},null,2)+'\n');
} finally { await browser.close(); }
