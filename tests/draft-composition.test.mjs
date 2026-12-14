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
async function player(file,width,height,expected=timeline) {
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
  assert.deepEqual(Object.entries(tl.labels),expected.scenes.map(s=>[s.id,s.start]));
  assert.equal(tl.duration(),expected.duration);
  return t=>{
    tl.seek(t);
    return ops;
  };
}

test('clean draft omits burned-in speech without removing timed cues or the title', async t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'academy-clean-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const edit = {fps:30, duration:3, scenes:scenes.slice(0,1)};
  const doc = {project:{aspect:'16:9'},visual:{burn_in_subtitles:false},beats:beats.slice(0,1)};
  const comp = buildComposition(dir,dir,doc,edit);
  const seek = await player(path.join(comp,'scene.js'),1920,1080,edit);
  const text = seek(1.5).filter(([op])=>op==='fillText').map(op=>op[1]).join(' ');
  assert.match(text,/Проверяем/);
  assert.doesNotMatch(text,/Реплика/);
  assert.equal(edit.scenes[0].captions[0].text,'Реплика 0');
});

test('a fractional frame time switches shots and captions on the exact frame in either direction', async t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'academy-cut-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const fps = 30, cut = 214/fps, change = 217/fps, end = 220/fps;
  const edit = {fps,duration:9,scenes:[
    {id:'goal',start:0,duration:cut,captions:[]},
    {id:'graph',start:cut,duration:9-cut,captions:[
      {text:'Первая',start:cut,end:change},{text:'Вторая',start:change,end}
    ]}
  ]};
  const comp = buildComposition(dir,dir,{project:{aspect:'16:9'},beats:beats.slice(0,2)},edit);
  const seek = await player(path.join(comp,'scene.js'),1920,1080,edit);
  for (const n of [213,214,215,216,217,218,219,220,221,220,217,214,213]) {
    const text = seek(n/fps).filter(([op])=>op==='fillText').map(op=>op[1]);
    assert.equal(text.includes('Условная схема'),n>=214,`shot on frame ${n}`);
    assert.equal(text.includes('Первая'),n>=214 && n<217,`first caption on frame ${n}`);
    assert.equal(text.includes('Вторая'),n>=217 && n<220,`second caption on frame ${n}`);
  }
});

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
  const demo = structuredClone(doc);
  demo.beats[1].draft = {labels:['Код','Каталог'],parallel:true};
  demo.beats[2].draft = {detail:'echo OK',terminal:{window:2,output:'OK',delay:.5,returned:true}};
  Object.assign(demo.beats[3].draft,{initialFocus:[.6,.1,.25,.3],focusScale:1,focusAt:.5});
  const dir2 = fs.mkdtempSync(path.join(dir,'side-by-side-'));
  const comp = buildComposition(dir,dir2,demo,timeline,assets);
  const view = await player(path.join(comp,'scene.js'),1920,1080);
  const written = t=>view(t).filter(([op])=>op==='fillText').map(op=>op[1]);
  assert.ok(written(4.5).includes('Каталог'));
  for (const word of ['Окно 2','$ echo OK','Ответ','OK','$ ▌']) assert.ok(written(7.5).includes(word));
  assert.ok(view(9.5).find(op=>op[0]==='strokeRect')[1]>view(10.5).find(op=>op[0]==='strokeRect')[1]);
  assert.deepEqual(view(9.5).find(op=>op[0]==='drawImage'),view(10.5).find(op=>op[0]==='drawImage'));
  const full = structuredClone(demo);
  full.beats[2].draft = {detail:'X=1 \\\nrun \\\n--local',terminal:{window:1}};
  full.beats[3].draft.fullscreen = true;
  assert.throws(()=>buildComposition(dir,fs.mkdtempSync(path.join(dir,'aspect-')),full,timeline,assets),
    /пропорции/);
  const screen = path.join(dir,'screen.png');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=blue:s=1920x1080','-frames:v','1',screen]);
  full.beats[3].draft.frame.sha256 = hashFile(screen);
  const fullDir = buildComposition(dir,fs.mkdtempSync(path.join(dir,'full-')),full,timeline,{result:screen});
  const fullView = await player(path.join(fullDir,'scene.js'),1920,1080);
  const drawn = fullView(7.5).filter(op=>op[0]==='fillText').map(op=>op[1]);
  assert.ok(drawn.includes('run \\') && drawn.includes('--local'));
  const paint = fullView(10.5);
  assert.deepEqual(paint.findLast(op=>op[0]==='drawImage').slice(2),[0,0,1920,1080]);
  assert.ok(paint.some(op=>op[0]==='fillText' && op[1]==='Реплика 3'));
  assert.ok(!paint.some(op=>op[0]==='fillText' && op[1]==='Кадр интерфейса'));
  demo.beats[3].draft.initialFocus = [.8,0,.4,.5];
  assert.throws(()=>buildComposition(dir,fs.mkdtempSync(path.join(dir,'bad-')),demo,timeline,assets),
    /область фокуса/);
  assert.throws(()=>buildComposition(dir,dir,doc,timeline,{result:path.join(dir,'..','x.png')}),/вне эпизода/);
  fs.writeFileSync(assets.result,'damaged');
  beats[3].draft.frame = {sha256:hashFile(assets.result)};
  const tmp = fs.mkdtempSync(path.join(dir,'stage-'));
  assert.throws(()=>buildComposition(dir,tmp,doc,timeline,assets),/читаемый кадр/);
});
