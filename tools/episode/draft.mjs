import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { assert, hashFile, localFile, readJson, root, writeJson } from './files.mjs';
import { gates, scriptContext } from './gates.mjs';
import { hf, probe } from './timeline.mjs';
import { checkDiagnostics, contactSheet } from './qa.mjs';
import {enabled} from './tutorial.mjs';
import {analyzeMovie} from './tutorial-media.mjs';
import { buildComposition } from './draft-composition.mjs';
import { draftVoice, verifyDraftVoice } from '../../voiceover/draft.mjs';

const load = (dir, name) => readJson(localFile(dir, name));
const status = dir => gates(dir, load(dir,'production-state.json'))[1];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-nostdin','-v','error','-xerror','-protocol_whitelist','file,pipe',...args],
  {maxBuffer:128 * 1024 * 1024});
const current = dir => localFile(dir,'draft/current');
const movie = base => localFile(base,'animatic.mp4');

function preflight(dir) {
  for (const [command,stage] of [['require','brief'],['ready','draft']])
    execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),command,dir,stage],{stdio:['ignore','ignore','inherit']});
  return scriptContext(dir);
}

export function draftTimeline(doc, voice) {
  const {fps} = doc.project;
  let frames = 0;
  const scenes = doc.beats.map(beat => {
    const take = voice.takes.find(t => t.beatId === beat.id);
    assert(!!take === !!beat.narration.trim(), 'Нет соответствия реплике ' + beat.id);
    const start = frames / fps;
    const speech = take?.duration ?? 0;
    // A spoken scene follows its measured recording. Silence and reading holds are author decisions.
    frames += Math.ceil((take ? speech + (beat.draft?.hold ?? 0) : beat.duration) * fps);
    const end = frames / fps;
    const captions = (take?.captions ?? []).map(c => ({text:c.text,start:start+c.start,end:start+c.end}));
    return {id:beat.id, start, end, duration:end-start, speech, captions, chapter:beat.draft?.chapter || beat.headline || beat.purpose,
      transition:beat.transition, frame:beat.draft?.frame?.sha256 ?? null, audio:take?.sha256 ?? null,
      text:take?.textSha256 ?? null, beat_sha256:digest(beat)};
  });
  return {version:1, fps, duration:frames/fps, scenes};
}

function clock(seconds) {
  const ms = Math.round(seconds*1000);
  const two = n => String(n).padStart(2,'0');
  return [Math.floor(ms/3600000), Math.floor(ms/60000)%60, Math.floor(ms/1000)%60].map(two).join(':')+'.'+String(ms%1000).padStart(3,'0');
}
function subtitles(timeline) {
  return 'WEBVTT\n\n'+timeline.scenes.flatMap(s=>s.captions).map(c =>
    clock(c.start)+' --> '+clock(c.end)+'\n'+c.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'\n').join('\n');
}

function pictures(dir, doc, legacy) {
  const assets = Object.create(null);
  for (const b of doc.beats) {
    const {frame,labels,detail} = b.draft ?? {};
    if (frame) {
      const file = localFile(dir,frame.path);
      assert(hashFile(file) === frame.sha256, 'Изменился исходный снимок ' + b.id);
      assets[b.id] = file;
    } else if (!legacy && !['title','text'].includes(b.academy.material)) {
      assert(labels || detail, 'Для сцены '+ b.id +' нужен проверенный кадр, схема или пояснение в draft');
    }
  }
  return assets;
}

// Place 48 kHz mono samples at absolute frame boundaries. No time stretching or truncation.
function mux(base, silent, raw, timeline, voice) {
  const fd = fs.openSync(raw,'wx');
  try {
    fs.ftruncateSync(fd, Math.round(timeline.duration*48000)*2);
    for (const take of voice.takes) {
      const scene = timeline.scenes.find(s => s.id === take.beatId);
      const pcm = ffmpeg('-i',localFile(base,take.path),'-ar','48000','-ac','1','-f','s16le','pipe:1');
      assert(pcm.length === Math.round(take.duration*48000)*2, 'Длина WAV изменилась');
      assert(fs.writeSync(fd,pcm,0,pcm.length,Math.round(scene.start*48000)*2) === pcm.length, 'Неполная запись PCM');
    }
  } finally { fs.closeSync(fd); }
  ffmpeg('-i',silent,'-f','s16le','-ar','48000','-ac','1','-i',raw,'-map','0:v:0','-map','1:a:0',
    '-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',movie(base));
}

// Compare every voiced second, including the tail. A silent or shortened track cannot pass on metadata alone.
function checkMix(base, raw) {
  const downsample = (...input) => ffmpeg(...input,'-map','0:a:0','-ac','1','-ar','8000','-f','s16le','pipe:1');
  const expected = downsample('-f','s16le','-ar','48000','-ac','1','-i',raw);
  const actual = downsample('-i',movie(base));
  assert(actual.length >= expected.length-2, 'Оборвана озвучка аниматика');
  let checked = 0;
  for (let start=0; start<expected.length; start+=16000) {
    let a=0, b=0, ab=0;
    const end = Math.min(expected.length, actual.length, start+16000);
    for (let i=start; i<end; i+=2) {
      const x=expected.readInt16LE(i), y=actual.readInt16LE(i);
      a+=x*x; b+=y*y; ab+=x*y;
    }
    if (a < 400*(end-start)) continue;
    assert(ab/Math.sqrt(a*b) > .9, 'Дорожка расходится с WAV на '+clock(start/16000));
    checked++;
  }
  assert(checked, 'В фильме нет измеримой речи');
  return checked;
}
function streams(file, timeline, aspect) {
  const {streams,format} = probe(file);
  const video = streams.find(s => s.codec_type === 'video'), audio = streams.find(s => s.codec_type === 'audio');
  const [w,h] = aspect.split(':').map(Number);
  const [n,d] = String(video?.avg_frame_rate).split('/').map(Number);
  const frame = 1/timeline.fps;
  assert(streams.length === 2 && video?.codec_name === 'h264' && audio?.codec_name === 'aac' &&
    video.width*h === video.height*w && Math.abs(n/d-timeline.fps)<.001, 'Ожидается видео H.264 и полная дорожка AAC');
  assert(Math.abs(Number(video.nb_frames) - timeline.duration*timeline.fps) < 1 &&
    [format, video, audio].every(s => Math.abs(Number(s.duration)-timeline.duration) <= frame+.001 &&
      Math.abs(Number(s.start_time)) <= frame+.001), 'Длительность аниматика расходится с таймлайном');
  return Number(format.duration);
}

const members = ['animatic.mp4','timeline.json','subtitles.ru.vtt','audio/manifest.json',
  'composition/index.html','composition/scene.js','hf-check.json'];
function hashes(base) {
  const files = [...members];
  function walk(name) {
    const file = localFile(base,name);
    if (fs.statSync(file).isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) if (child !== '.DS_Store') walk(name+'/'+child);
    } else files.push(name);
  }
  walk('composition/assets');
  return Object.fromEntries(files.map(name=>[name,hashFile(localFile(base,name))]));
}

function summary(timeline,voice) {
  const chapters = timeline.scenes.filter((s,i,all) => i===0 || s.chapter!==all[i-1].chapter)
    .map(s=>({beat:s.id,at:clock(s.start),title:s.chapter}));
  return {voice:voice.voice, fallback:voice.fallback, chapters,
    provisional:timeline.scenes.filter(s=>!s.frame).map(s=>s.id)};
}

export function verifyDraft(dir, base=current(dir)) {
  assert(fs.existsSync(localFile(base,'report.json')), 'Нет полного аниматика. Выполните cut draft после Gate 1');
  const report = load(base,'report.json');
  assert(report.version === 1 && report.inputs === scriptContext(dir).inputs, 'Аниматик устарел относительно сценария или рецензии');
  assert(isDeepStrictEqual(report.sha256, hashes(base)), 'Контрольные суммы аниматика не совпадают');
  const doc = load(dir,'beats.json');
  const voice = verifyDraftVoice(base,doc);
  const timeline = draftTimeline(doc,voice);
  assert(isDeepStrictEqual(load(base,'timeline.json'),timeline) &&
    fs.readFileSync(localFile(base,'subtitles.ru.vtt'),'utf8') === subtitles(timeline), 'Таймлайн или субтитры расходятся с репликами');
  for (const [key,value] of Object.entries(summary(timeline,voice)))
    assert(isDeepStrictEqual(report[key],value), 'Сведения об аниматике расходятся с фильмом: ' + key);
  checkDiagnostics(load(base,'hf-check.json'));
  assert(report.duration === streams(movie(base),timeline,doc.project.aspect) && report.voice_windows > 0,
    'Не подтверждены длительность и синхронность аниматика');
  return timeline;
}

export function locate(dir, time, until) {
  function seconds(value) {
    assert(/^(?:\d+:)?\d+:[0-5]\d(?:\.\d{1,3})?$/.test(value), 'Нужен таймкод ММ:СС или ЧЧ:ММ:СС.ммм');
    return value.split(':').reduce((n,v) => n*60+Number(v),0);
  }
  const timeline = verifyDraft(dir);
  const start = seconds(time), end = until ? seconds(until) : start;
  assert(start < timeline.duration && start <= end && end <= timeline.duration, 'Таймкод вне аниматика');
  const scenes = timeline.scenes.filter(s=>s.end>start && (end===start ? s.start<=start : s.start<end));
  return {revision:status(dir).revision,sha256:hashFile(movie(current(dir))), scenes:scenes.map(s=>({
    id:s.id,chapter:s.chapter,start:clock(s.start),end:clock(s.end),transition:s.transition,
    captions:s.captions.filter(c=>c.end>start && (end===start ? c.start<=start : c.start<end))}))};
}

// A spot check warms only the local cache. Never touch the active draft or the production manifest.
export function sampleDraft(dir, beatId) {
  const {inputs} = preflight(dir);
  const doc = load(dir,'beats.json');
  const beat = doc.beats.find(b => b.id === beatId);
  assert(beat?.narration.trim(), 'Нет реплики ' + beatId);
  const tmp = fs.mkdtempSync(path.join(dir,'.sample-'));
  try {
    const {takes,voice,fallback} = draftVoice(dir,tmp,{...doc,beats:[beat]});
    assert(inputs === preflight(dir).inputs,'Сценарий изменился во время синтеза');
    const take = takes[0];
    return {voice,fallback,beatId,duration:take.duration,reused:take.reused,
      file:localFile(dir,'draft/cache/'+take.cacheKey+'/voice.wav')};
  } finally { fs.rmSync(tmp,{force:true,recursive:true}); }
}

function changes(dir,timeline,voice) {
  const previous = localFile(dir,'draft/current/timeline.json');
  let before = [];
  if (fs.existsSync(previous)) {
    const report = localFile(dir,'draft/current/report.json');
    try {
      assert(readJson(report).sha256['timeline.json']===hashFile(previous),'Изменился таймлайн');
      before = readJson(previous).scenes;
    } catch { console.error('Нет проверенной базы сравнения. Проверьте прежнюю редакцию в истории.'); }
  }
  const after = timeline.scenes;
  const ids = new Set([...before,...after].map(s=>s.id));
  const changed=[], speech=[];
  for (const id of ids) {
    const a=before.find(s=>s.id===id), b=after.find(s=>s.id===id);
    if (a?.beat_sha256!==b?.beat_sha256 || before.indexOf(a)!==after.indexOf(b)) changed.push(id);
    if ((a?.text ?? null)!==(b?.text ?? null)) speech.push(id);
  }
  const media = scenes => new Set(scenes.flatMap(s=>[s.audio,s.frame]).filter(Boolean));
  const old = media(before), assets = [...media(after)];
  const reused = assets.filter(hash=>old.has(hash)).length;
  return {changed, speech, reused_fraction:before.length && assets.length ? reused/assets.length : 'unknown',
    regenerated:voice.takes.filter(t=>!t.reused && before.some(b=>b.id===t.beatId && b.audio)).length};
}

function publish(dir,base) {
  const dest = current(dir);
  const previous = fs.existsSync(dest) && localFile(dir,'draft/history/'+randomUUID());
  if (previous) {
    fs.mkdirSync(path.dirname(previous),{recursive:true});
    fs.renameSync(dest,previous);
  }
  try { fs.renameSync(base,dest); }
  catch (error) {
    if (previous) fs.renameSync(previous,dest);
    throw error;
  }
}

export function renderDraft(dir,tmp,commit,attempt) {
  const {inputs,legacy} = preflight(dir);
  const initial = status(dir);
  if (!legacy && initial.status==='approve') {
    verifyDraft(dir);
    if (attempt) attempt.reused=true;
    return movie(current(dir));
  }
  const doc = load(dir,'beats.json');
  const assets = pictures(dir,doc,legacy);
  const base = path.join(tmp,'draft');
  fs.mkdirSync(base);
  const voice = draftVoice(dir,base,doc);
  const timeline = draftTimeline(doc,voice);
  writeJson(path.join(base,'timeline.json'),timeline);
  fs.writeFileSync(path.join(base,'subtitles.ru.vtt'),subtitles(timeline));
  const comp = buildComposition(dir,base,doc,timeline,assets);
  execFileSync('python3',[path.join(root,'tools/episode/local_resources.py'),comp]);
  const diagnostics = JSON.parse(hf('check',comp,'--no-cache','--json'));
  checkDiagnostics(diagnostics);
  writeJson(path.join(base,'hf-check.json'),diagnostics);
  const silent = path.join(tmp,'silent.mp4'), raw = path.join(tmp,'mix.pcm');
  if (attempt) attempt.rendered=true;
  hf('render',comp,'--fps',String(timeline.fps),'--quality','looks','-o',silent);
  mux(base,silent,raw,timeline,voice);
  ffmpeg('-i',movie(base),'-map','0:v:0','-map','0:a:0','-f','null','-');
  const report = {version:1, inputs, created_at:new Date().toISOString(), ...summary(timeline,voice),
    duration:streams(movie(base),timeline,doc.project.aspect), voice_windows:checkMix(base,raw), sha256:hashes(base),
    changes:changes(dir,timeline,voice)};
  if (enabled(dir)) {
    report.tutorial=analyzeMovie(dir,'draft',base,timeline);
    const sheet=path.join(base,'contact.jpg');
    contactSheet(movie(base),sheet,timeline,report.tutorial.frames);
    report.contact_sha256=hashFile(sheet);
  }
  writeJson(path.join(base,'report.json'),report);
  verifyDraft(dir,base);
  commit(dir,()=>{
    assert(preflight(dir).inputs===inputs && initial.revision===status(dir).revision, 'Материалы или решение изменились во время сборки');
    publish(dir,base);
  });
  console.error(JSON.stringify({...report,revision:status(dir).revision,review_only:legacy},null,2));
  return movie(current(dir));
}
