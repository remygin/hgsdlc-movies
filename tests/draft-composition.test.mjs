import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { gsap } from 'gsap';
import { execFileSync } from 'node:child_process';
import { buildComposition } from '../tools/episode/draft-composition.mjs';
import { hashFile } from '../tools/episode/files.mjs';

const beats = [
  {id:'goal', purpose:'Проверяем результат', academy:{material:'title'}, transition:'wipe'},
  {id:'graph', purpose:'Передача данных', academy:{material:'diagram'}, transition:'slide',
    draft:{labels:['Вход','Обработка','Результат'],detail:'Проверяем порядок шагов',label:'Шаги'}},
  {id:'terminal', purpose:'Команда', academy:{material:'code'}, transition:'fade',
    draft:{detail:'echo "</script>"'}},
  {id:'result', purpose:'Результат', academy:{material:'screenshot'}, transition:'cut',
    draft:{focus:[.1,.1,.25,.3]}},
  {id:'note', purpose:'Повторите шаг', academy:{material:'text'}, transition:'cut',
    draft:{detail:'Проверьте версию'}}
];
const scenes = beats.map(({id},i)=>({id,start:i*3,duration:3,speech:i===1?0:2,
  captions:i===1 ? [] : [{text:'Реплика '+i,start:i*3,end:i*3+2}]}));
const timeline = {fps:30, duration:15, scenes};

// Record painting operations at GSAP time, independently of any browser.
async function player(file,width,height) {
  let ops = [];
  const tl = gsap.timeline({paused:true});
  const c = {globalAlpha:1,measureText:s=>({width:parseInt(c.font.split(' ')[1])*s.length*.55})};
  for (const key of ['createLinearGradient','createRadialGradient']) c[key] = ()=>({addColorStop(){}});
  c.fillRect = (...args)=>{if (args[2]===width && args[3]===height) ops=[];};
  for (const key of ['save','restore','fillText','drawImage','translate','strokeRect','rotate',
    'beginPath','moveTo','lineTo','fill','stroke','closePath','clip','rect']) c[key] = (...args)=>ops.push([key,...args]);
  const image = {naturalWidth:1800,naturalHeight:1000,decode:()=>Promise.resolve()};
  const document = {getElementById:id=>id==='field'?{width,height,getContext:()=>c}:image, fonts:{load(){}}};
  const window = {};
  const build = vm.runInNewContext(fs.readFileSync(file,'utf8')+'\nbuildScene',{document,window});
  build(tl);
  await window.ready;
  assert.deepEqual(Object.entries(tl.labels),scenes.map(s=>[s.id,s.start]));
  assert.equal(tl.duration(),timeline.duration);
  return t=>{
    tl.seek(t);
    return ops;
  };
}

test('animatic scenes use local assets, preserve caption boundaries and seek both ways', async t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'academy-scene-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const assets = {result:path.join(dir,'source.png')};
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=blue:s=1800x1000','-frames:v','1',assets.result]);
  beats[3].draft.frame = {sha256:hashFile(assets.result)};
  for (const [aspect,w,h] of [['16:9',1920,1080],['9:16',1080,1920],['1:1',1080,1080],['3:4',1080,1440]]) {
    const tmp = fs.mkdtempSync(path.join(dir,'stage-'));
    const output = buildComposition(dir,tmp,{project:{aspect},beats},timeline,assets);
    const script = path.join(output,'scene.js');
    assert.doesNotMatch(fs.readFileSync(script,'utf8'),/<\/script>/);
    assert.match(fs.readFileSync(path.join(output,'index.html'),'utf8'),new RegExp(`data-width="${w}" data-height="${h}"`));
    execFileSync('python3',['tools/episode/local_resources.py',output]);
    const seek = await player(script,w,h);
    const words = time=>seek(time).filter(([op])=>op==='fillText').map(op=>op[1]);
    assert.ok(words(1.9).includes('Реплика 0'));
    assert.ok(!words(2).includes('Реплика 0'));
    assert.ok(words(4.5).includes('Условная схема'));
    assert.ok(words(4.5).includes('Шаги'));
    assert.ok(words(8).includes('echo "</script>"'));
    const zoom = time=>seek(time).find(([op])=>op==='drawImage')[4];
    assert.ok(zoom(10.2)>zoom(9.1));
    assert.ok(words(13).includes('Проверьте версию'));
    const previous = seek(4.4);
    assert.notDeepEqual(previous,seek(5));
    seek(10);
    seek(1);
    assert.deepEqual(previous,seek(4.4));
  }
  const doc = {project:{aspect:'16:9'},beats};
  assert.throws(()=>buildComposition(dir,dir,doc,timeline,{result:path.join(dir,'..','x.png')}),/вне эпизода/);
  fs.writeFileSync(assets.result,'damaged');
  beats[3].draft.frame = {sha256:hashFile(assets.result)};
  const tmp = fs.mkdtempSync(path.join(dir,'stage-'));
  assert.throws(()=>buildComposition(dir,tmp,doc,timeline,assets),/читаемый кадр/);
});
