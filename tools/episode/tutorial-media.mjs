import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual as same} from 'node:util';
import {assert, hashFile, localFile, readJson} from './files.mjs';
import {digest, family, enabled, checkRules} from './tutorial.mjs';

const round = seconds => Math.round(seconds*1000)/1000;
const key = s => s.beat_id ?? s.id;
const read = (dir,name) => readJson(localFile(dir,name));
const voiced = s => !!(s.voice ?? s.speech);
const threshold = 2;

// The unit is a transition between two spoken beats, including intervening silent beats.
export function measureGaps(scenes,pcm,previous=[],shots=null) {
  const spans=[], silent=[], gaps=[], drift=[];
  const old = new Map(previous.map(g=>[JSON.stringify([g.from,g.to]),g.seconds]));
  for (const [index,scene] of scenes.entries()) {
    if (!voiced(scene)) continue;
    const id=key(scene), start=Math.round(scene.start*16000), end=Math.round(scene.end*16000);
    let first=null,last=null;
    for (let i=start;i+160<=Math.min(end,pcm.length);i+=160) {
      let power=0;
      for(let j=i;j<i+160;j++) power+=pcm[j]*pcm[j];
      if(power/160>10**(-38/10)) {
        first ??= scene.start+(i-start)/16000;
        last=scene.start+(i-start+160)/16000;
      }
    }
    if(first===null) { silent.push(id); continue; }
    const before=spans.at(-1);
    if(before){
      const seconds=round(first-before.last);
      const baseline=old.get(JSON.stringify([before.id,id]));
      gaps.push({from:before.id,to:id,at:round(before.last),seconds,
        ...(baseline===undefined ? {} : {draft:baseline,new_long:seconds>=threshold && baseline<threshold})});
    }
    const clips=scene.recordings ?? [];
    const clicks=shots?.[index]?.clicks?.map(c=>scene.start+c.at) ?? [];
    if (clicks.length) {
      // Ignore sub-window jitter at the boundary of the 10 ms RMS detector.
      const outside=clicks.filter(t=>t<first-.01 || t>last+.01);
      if (outside.length) drift.push({id,clicks:outside.map(round),speech:[round(first),round(last)]});
    } else if(clips.length){
      const action=Math.min(...clips.map(c=>c.start));
      if(clips.every(c=>c.start>last+.01 || c.end<first-.01))
        drift.push({id,at:round(action),speech:[round(first),round(last)]});
    }
    spans.push({id,first,last});
  }
  const long=gaps.filter(g=>g.seconds>=threshold);
  return {threshold,db:-38,window_ms:10,gaps,long,silent,drift,
    maximum:gaps.length?Math.max(...gaps.map(g=>g.seconds)):null,
    total:round(gaps.reduce((sum,g)=>sum+g.seconds,0))};
}

function sound(video,timeline,baseline,shots) {
  const raw=timeline.scenes.some(voiced) ? execFileSync('ffmpeg',['-nostdin','-v','error','-xerror',
    '-protocol_whitelist','file,pipe','-i',video,'-vn','-ar','16000','-ac','1','-f','f32le','-'],
    {maxBuffer:256*1024*1024}) : Buffer.alloc(0);
  return measureGaps(timeline.scenes,new Float32Array(raw.buffer,raw.byteOffset,raw.length/4),baseline,shots);
}

// Read literal composition metadata, never execute a scene script.
export function readShots(composition) {
  const manifest=localFile(composition,'academy-shots.json');
  const scene=localFile(composition,'scene.js');
  if(!fs.existsSync(scene)) return fs.existsSync(manifest)?readJson(manifest):null;
  const source=fs.readFileSync(scene,'utf8');
  const match=/(?:,|\bconst\s+)\s*shots\s*=\s*(?=\[)/.exec(source);
  if(!match) return fs.existsSync(manifest)?readJson(manifest):null;
  const start=match.index+match[0].length;
  let depth=0,quote=false;
  for(let i=start;i<source.length;i++) {
    const c=source[i];
    if(quote && c==='\\') {i++;continue;}
    if(c==='"') quote=!quote;
    if(quote) continue;
    if(c==='[') depth++;
    if(c===']' && --depth===0) {
      try { return JSON.parse(source.slice(start,i+1)); } catch {return null;}
    }
  }
  return null;
}

export function inspectSeries(doc,scenes,shots) {
  const ids=doc.beats.map(b=>b.id);
  assert(same(ids,scenes.map(key)),'P04 Неверная последовательность планов');
  if(shots!==null) assert(Array.isArray(shots) && same(ids,shots.map(s=>s.id)),'P04 Карта композиции не совпадает с планами');
  const families={},marked=[],numbers=[],runs=[],areas=[],masks=[];
  let run=null;
  for (const [i,b] of doc.beats.entries()){
    const s=shots?.[i], id=b.id;
    const type=s?.pane || s?.terminal ? 'terminal' : family(b,doc);
    (families[type]??=[]).push(id);
    const visible=[s?.title,s?.headline,s?.detail,s?.label,s?.tag,...(s?.labels??[]),b.headline];
    if(visible.some(t=>typeof t==='string' && /(?:^|[^\p{L}\d])E(?:P-?)?\d{2,}(?![\p{L}\d])/iu.test(t))) numbers.push(id);
    if(s?.dim || s?.mask) masks.push(id);
    if(!s?.focus && !s?.initialFocus && !s?.dim && !s?.mask) {run=null;continue;}
    if(!run) {run=[];runs.push(run);}
    run.push(id);
    marked.push(id);
    for(const box of [s.initialFocus,s.focus]){
      if(Array.isArray(box) && box.length===4 && box.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
        areas.push({id,outside:round(1-box[2]*box[3])});
    }
  }
  const longest=runs.sort((a,b)=>b.length-a.length)[0]??[];
  const busiest=scenes.map((s,i)=>({id:ids[i],at:s.start,
    weight:(shots?.[i]?.clicks?.length??0)+(s.recordings?.length??0)+(marked.includes(ids[i])?1:0)}))
    .sort((a,b)=>b.weight-a.weight)[0];
  return {families,numbers,busiest,subtitles:scenes.filter(s=>s.subtitles?.length).map(key),
    effects:shots===null ? null : {marked,masks,areas,longest,adjacent:runs.filter(r=>r.length>1)}};
}

export function sampleFrames(timeline) {
  const frames = Math.round(timeline.duration*timeline.fps);
  const samples=new Set([0,frames-1]);
  // One frame per beat, even for an isolated terminal or an atypical scene.
  for (const s of timeline.scenes) samples.add(Math.min(frames-1,Math.floor((s.start+s.end)*.5*timeline.fps)));
  return [...samples].sort((a,b)=>a-b);
}

export function analyzeMovie(dir,stage,base,timeline) {
  assert(['draft','preview'].includes(stage),'episode check DIR draft|preview');
  const draft=stage==='draft', video=localFile(base,draft?'animatic.mp4':'preview.mp4');
  const doc=read(dir,'beats.json');
  const sceneDir=localFile(draft?base:dir,'composition');
  const reference=localFile(dir,'draft/current/report.json');
  let baseline;
  if(!draft && fs.existsSync(reference)) {
    baseline=readJson(reference).tutorial?.audio.gaps;
    if(!baseline) {
      const current=localFile(dir,'draft/current');
      baseline=sound(localFile(current,'animatic.mp4'),read(current,'timeline.json')).gaps;
    }
  }
  const shots=readShots(sceneDir);
  const visual=inspectSeries(doc,timeline.scenes,shots);
  const audio=sound(video,timeline,baseline,shots);
  const regression=enabled(dir) ? checkRules(dir,doc,read(dir,'recording-plan.json')) : [];
  return {stage,sha256:hashFile(video),audio,visual,regression,frames:sampleFrames(timeline)};
}

export function inspectMovie(dir,stage) {
  const base=localFile(dir,stage==='draft'?'draft/current':'previews');
  return analyzeMovie(dir,stage,base,read(base,'timeline.json'));
}

// Reviewer fills observations on the existing gate, never a new approval.
export function reviewTemplate(report) {
  const {audio,visual}=report;
  const questions=[
    ...(report.regression??[]).map(r=>'regression:'+r.id),
    ...audio.long.map(g=>'gap:'+g.from+'→'+g.to),
    ...audio.drift.map(d=>'sync:'+d.id),
    ...Object.keys(visual.families).map(f=>'design:'+f),
    'motion:'+visual.busiest.id,'smallest-field','subtitles','visible-titles',
    ...(visual.effects===null ? ['manual-overlay-audit'] :
      visual.effects.adjacent.length ? ['repeated-effects'] : [])
  ];
  return {subject:digest(report),notes:Object.fromEntries(questions.map(q=>[q,'']))};
}

export function verifyObservations(report,receipt,subtitles) {
  const expected=reviewTemplate(report);
  assert(!report.audio.silent.length,'P03 Не найдена речь '+report.audio.silent.join(', '));
  assert(!report.visual.numbers.length,'P04 Уберите внутренний номер из '+report.visual.numbers.join(', '));
  if(!subtitles && report.stage==='preview')
    assert(!report.visual.subtitles.length,'P04 Субтитры в композиции отключены профилем');
  assert(receipt?.subject===expected.subject,'P03/P04 Проверка устарела. Выполните episode check DIR '+report.stage+' --prepare');
  const missing=Object.keys(expected.notes).filter(k=>typeof receipt.notes?.[k]!=='string'||!receipt.notes[k].trim());
  assert(!missing.length,'P03/P04 Запишите наблюдения для '+missing.join(', '));
}

export function subtitleProfile(dir) {
  const text=fs.readFileSync(localFile(dir,'visual-direction.md'),'utf8');
  const matches=[...text.matchAll(/^Субтитры — (да|нет)\s*$/gmi)];
  assert(matches.length===1,'P04 Укажите в visual-direction.md «Субтитры — да» или «Субтитры — нет»');
  return matches[0][1].toLowerCase()==='да';
}

export function checkMedia(dir,stage) {
  const current=stage==='draft'?'draft/current':'previews';
  const base=localFile(dir,current);
  const saved=read(base,stage==='draft'?'report.json':'qa.json').tutorial;
  const report=inspectMovie(dir,stage);
  assert(same(saved,report),'P03/P04 Устарел анализ '+stage+'. Повторите сборку');
  assert(read(base,stage==='draft'?'report.json':'qa.json').contact_sha256===hashFile(localFile(base,'contact.jpg')),
    'P04 Контактный лист изменился');
  const file=localFile(dir,'tutorial/'+stage+'-review.json');
  verifyObservations(report,fs.existsSync(file)?readJson(file):null,stage==='draft'||subtitleProfile(dir));
  return report;
}
