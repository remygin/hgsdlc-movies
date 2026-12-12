import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const output = path.join(root, 'output/style-bake-off/qa');
const scenes = JSON.parse(await fs.readFile(path.join(here, 'scene-contract.json'))).scenes;
const labels = process.argv.slice(2);
const concepts = labels.length ? labels : ['a','b','c','d'];
const marks = [1.4,3.8,5.1,7.3,10.2,14.4,16.9,21.3,24.5,27.7,30.5,34.8,37.4,40.5,45.4,49.5,52.7,54.1];
const shuffled = [12,2,8,1,16,5,14,0,9,3,11,17,6,13,7,15,4,10].map(i => marks[i]);
const hash = data => createHash('sha256').update(data).digest('hex');
function comparePixels(current, reference, width) {
  assert.equal(current.length,reference.length);
  let changed = 0, overTwo = 0, maxChannelDelta = 0, left=Infinity,top=Infinity,right=-1,bottom=-1;
  for (let i=0; i<current.length; i+=3) {
    const delta = Math.max(Math.abs(current[i]-reference[i]),Math.abs(current[i+1]-reference[i+1]),Math.abs(current[i+2]-reference[i+2]));
    if(delta) changed++;
    if(delta>2) {
      overTwo++;
      const x=(i/3)%width, y=Math.floor(i/(3*width));
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
    }
    maxChannelDelta = Math.max(delta,maxChannelDelta);
  }
  return {changed,overTwo,maxChannelDelta,overTwoBounds:overTwo?[left,top,right,bottom]:null};
}
const hfPackage = path.join(root,'node_modules/hyperframes');
const version = JSON.parse(await fs.readFile(path.join(hfPackage,'package.json'))).version;
assert.equal(version,'0.10.36');
const hfDist = path.join(hfPackage,'dist');
async function nativeModule(name) {
  const match = (await fs.readdir(hfDist)).filter(f => f.startsWith(name+'-') && f.endsWith('.js'));
  assert.equal(match.length,1);
  return import(path.join(hfDist,match[0]));
}
const {bundleWithLocalizedFonts} = await nativeModule('bundleWithLocalizedFonts');
const {serveStaticProjectHtml} = await nativeModule('staticProjectServer');

async function sourceDigest(dir) {
  const files = ['index.html', ...(await fs.readdir(path.join(dir, 'scenes'))).sort().map(f=>'scenes/'+f),
    ...(await fs.readdir(path.join(dir, 'assets'))).sort().map(f=>'assets/'+f)];
  const pairs = await Promise.all(files.map(async file => [file, hash(await fs.readFile(path.join(dir,file)))]));
  return hash(JSON.stringify(pairs));
}

async function check(browser, key) {
  assert(/^[abcd]$/.test(key));
  const dir = path.join(here, '../concept-'+key, 'composition');
  const initialDigest = await sourceDigest(dir);
  const lint = JSON.parse(execFileSync(process.execPath,[path.join(root,'tools/media/hyperframes.mjs'),
    'lint',dir,'--json'],{encoding:'utf8',cwd:root}));
  assert(lint.ok, 'Composition failed Academy wrapper validation');
  // Use the exact native bundler and loopback server used by HF snapshot in this lockfile.
  // This isolates the 1920 × 1080 composition surface from Studio's responsive editing chrome.
  const html = await bundleWithLocalizedFonts(dir,undefined,{entryFile:'index.html'});
  const server = await serveStaticProjectHtml(dir,html,undefined,[],false);
  const origin = new URL(server.url).origin;
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const context = await browser.newContext({viewport:{width:1920,height:1080},serviceWorkers:'block'});
  const refused = new Set();
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin || url.protocol === 'blob:' || url.protocol === 'data:') return route.continue();
    refused.add(url.origin);
    return route.abort();
  });
  try {
    const frame = await context.newPage();
    await frame.goto(server.url);
    await frame.waitForFunction(()=>window.__playerReady && window.__player?.renderSeek &&
      document.querySelectorAll('#canvas .clip.frame').length===6);
    await frame.evaluate(async()=>{
      window.__player.pause();
      await Promise.all([...document.fonts].map(font=>font.load()));
      await Promise.all([...document.images].map(image=>image.decode()));
    });
    const samples = [];
    const baseline = new Map();
    let detail = null;
    for (const [direction, order] of [['forward',marks],['reverse',[...marks].reverse()],['random',shuffled]]) {
      for (const at of order) {
        const state = await frame.evaluate(async time => {
          window.__player.renderSeek(time,{exact:true});
          window.gsap.ticker.tick();
          await window.__hfWaitForSeekCompletion?.({videoFrames:false,timeoutMs:1500});
          await document.fonts.ready;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const visible = node => {const css=getComputedStyle(node); return css.visibility==='visible' && css.display!=='none' && +css.opacity>0;};
          const scene = [...document.querySelectorAll('#canvas .clip.frame')].filter(visible).map(n=>n.id);
          const captions = [...document.querySelectorAll('#canvas .clip.caption')].filter(visible).map(n=>n.id);
          const scheduledCaptions = [...document.querySelectorAll('#canvas .clip.caption')].filter(n => {
            const start=+n.dataset.start;
            return time>=start && time<start+(+n.dataset.duration);
          }).map(n=>n.id);
          const current = document.getElementById(scene[0]);
          const geometry = current ? [current,...current.querySelectorAll('[id]')].map(node=>{
            const css = getComputedStyle(node), rect = node.getBoundingClientRect();
            return [node.id,css.visibility,css.opacity,css.transform,
              ...[rect.x,rect.y,rect.width,rect.height].map(v=>Math.round(v*1000)/1000)];
          }) : [];
          return {time:window.__player.getTime(),scene,captions,scheduledCaptions,geometry};
        }, at);
        const {data:rgb,info} = await sharp(await frame.screenshot()).removeAlpha().raw().toBuffer({resolveWithObject:true});
        assert.equal(info.channels,3);
        const geometrySha256 = hash(JSON.stringify(state.geometry));
        delete state.geometry;
        if(direction==='forward') baseline.set(at,{rgb,geometrySha256});
        const reference=baseline.get(at), delta=comparePixels(rgb,reference.rgb,info.width);
        const geometryIdentical = geometrySha256===reference.geometrySha256;
        if (delta.overTwo && !detail) {
          const [l,t,r,b]=delta.overTwoBounds;
          const left=Math.max(0,l-12), top=Math.max(0,t-12);
          const width=Math.min(info.width-left,r-l+25),height=Math.min(info.height-top,b-t+25);
          if(width<100 && height<100) {
            const inspect=async(buffer)=>sharp(buffer,{raw:info}).extract({left,top,width,height})
              .resize(width*6,height*6,{kernel:'nearest'}).png().toBuffer();
            const [forward,target]=await Promise.all([inspect(reference.rgb),inspect(rgb)]);
            detail='seek-detail-'+key+'.png';
            await sharp({create:{width:width*12,height:height*6,channels:3,background:'white'}})
              .composite([{input:forward,left:0,top:0},{input:target,left:width*6,top:0}])
              .png().toFile(path.join(output,detail));
          }
        }
        const expected = scenes.find(s=>at>=s.start && at<s.end).id;
        const valid = Math.abs(state.time-at)<0.001 && state.scene.length===1 && state.scene[0]===expected &&
          JSON.stringify(state.captions)===JSON.stringify(state.scheduledCaptions);
        samples.push({direction,at,...state,geometrySha256,geometryIdentical,frameSize:[info.width,info.height],
          pixelSha256:hash(rgb),delta,valid});
      }
    }
    const mismatches = samples.filter(s=>!s.valid || !s.geometryIdentical || s.delta.overTwo>64 || s.delta.maxChannelDelta>40)
      .map(s=>({direction:s.direction,at:s.at,stateValid:s.valid,geometryIdentical:s.geometryIdentical,delta:s.delta}));
    const finalDigest = await sourceDigest(dir);
    const result = {
      concept:key, runtime:'HyperFrames 0.10.36 native snapshot bundle / window.__player.renderSeek', chromium: browser.version(),
      nativePlayerDuration: await frame.evaluate(()=>window.__player.getDuration()),
      method:'One native snapshot surface per concept. 18 forward + 18 backward + 18 non-monotonic seeks. Compare RGB per pixel; report all differences above 2/255 and fail when more than 64 pixels differ above that level or any channel differs by more than 40/255. Require identical geometry, transforms, visibility and opacity of every named element in the active scene plus exact expected scene and caption identities.',
      detail,
      sourceDigest:initialDigest,sourceUnchanged:initialDigest===finalDigest,
      blockedExternalOrigins:[...refused], marks, mismatches, samples,
      ok:initialDigest===finalDigest && !mismatches.length,
    };
    await fs.writeFile(path.join(output,'seek-'+key+'.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify({concept:key,ok:result.ok,mismatches:result.mismatches,sourceUnchanged:result.sourceUnchanged}));
    return result.ok;
  } finally {
    await context.close();
    await server.close();
  }
}

await fs.mkdir(output,{recursive:true});
const browser = await chromium.launch();
try {
  for (const key of concepts) if (!await check(browser,key)) process.exitCode = 1;
} finally {
  await browser.close();
}
