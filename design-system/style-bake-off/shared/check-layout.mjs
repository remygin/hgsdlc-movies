import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const study=fileURLToPath(new URL('../',import.meta.url));
const browser=await chromium.launch();
const result={method:'Static local SVG in 1920x1080. Test glyph ink bounds and text widths at rest, including the two branches. Additional sample names are measured in a detached test, not rendered in the reels.',variants:{}};
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080},offline:true});
  for (const k of 'abcd'){
    const dir=path.join(study,'concept-'+k,'composition');
    await page.goto(new URL('../concept-'+k+'/composition/index.html',import.meta.url).href);
    const tests={};
    for (const scene of ['workflow','context','attempts']){
      const source=await fs.readFile(path.join(dir,'scenes',scene+'.html'),'utf8');
      tests[scene]=await page.evaluate(async ({scene,source})=>{
        const template=document.createElement('template');
        template.innerHTML=source;
        const fragment=template.content.querySelector('template').content;
        fragment.querySelectorAll('script').forEach(n=>n.remove());
        document.querySelector('#canvas').replaceChildren(fragment);
        await Promise.all([...document.fonts].map(font=>font.load()));
        const nodes=[...document.querySelectorAll('.diagram text')];
        // Browser line boxes include the upper and lower leading, which can overlap without touching glyphs.
        const ctx=document.createElement('canvas').getContext('2d');
        const boxes=nodes.map(n=>{
          const rect=n.getBoundingClientRect(), css=getComputedStyle(n), m=n.getScreenCTM();
          ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
          const ink=ctx.measureText(n.textContent);
          const baseline=m.f+m.d*Number(n.getAttribute('y'));
          return {x:rect.left,left:rect.left,right:rect.right,
            top:baseline-ink.actualBoundingBoxAscent*m.d, bottom:baseline+ink.actualBoundingBoxDescent*m.d};
        });
        const errors=[];
        for (const [i,r] of boxes.entries()){
          const name=nodes[i].textContent;
          if(r.x<90||r.right>1830||r.top<310||r.bottom>910) errors.push(name+' outside diagram');
          for(let j=0;j<i;j++){
            // Four successive values of the same output field are mutually exclusive.
            const a=nodes[i].closest('[id^="flow-result"]'), b=nodes[j].closest('[id^="flow-result"]');
            if(a && b && a!==b) continue;
            const t=boxes[j];
            if(Math.min(t.right,r.right)-Math.max(t.left,r.left)>1 && Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>1)
              errors.push(name+' overlaps '+nodes[j].textContent);
          }
        }
        const stress=[];
        if(scene==='attempts'){
          const tag=document.querySelector('#hist-try0 text');
          const max=264;
          for(const label of ['prepare-examples','meetingroom-examples@0.1','Подготовка примеров бронирования']){
            tag.textContent=label;
            const width=Math.ceil(tag.getComputedTextLength());
            stress.push({label,width,available:max,fits:width<=max});
          }
        }
        return {labels:nodes.length,errors,stress};
      },{scene,source});
      assert(tests[scene].labels>8);
      assert.deepEqual(tests[scene].errors,[],k+' '+scene+' '+tests[scene].errors.join(', '));
    }
    result.variants[k]=tests;
  }
  await fs.writeFile(path.resolve(study,'../../output/style-bake-off/qa/layout-stress.json'),JSON.stringify(result,null,2)+'\n');
  console.log(result.variants.c);
} finally { await browser.close(); }
