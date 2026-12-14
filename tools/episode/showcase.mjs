import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {assert,hashFile,localFile,readJson,writeJson} from './files.mjs';
import {digest} from './tutorial.mjs';
import {gates} from './gates.mjs';
import {writeReviewPage} from './study-page/review.mjs';

const read=(dir,name)=>readJson(localFile(dir,name));
const media='review-media/';
const baseline=stage=>media+stage+'-shown.json';
const current=media+'current.json';

function replace(dir,name,data) {
  const temp=localFile(dir,media+randomUUID()+'.tmp');
  try {
    writeJson(temp,data);
    fs.renameSync(temp,localFile(dir,name));
  } finally { fs.rmSync(temp,{force:true}); }
}

export function inheritBaselines(dir,from) {
  for (const stage of ['draft','preview']) {
    const file=localFile(from,baseline(stage));
    if (!fs.existsSync(file)) continue;
    fs.mkdirSync(localFile(dir,'review-media'),{recursive:true});
    replace(dir,baseline(stage),readJson(file));
  }
}

export function pageRevision(dir,stage) {
  assert(['draft','preview'].includes(stage),'episode review DIR draft|preview');
  const list=gates(dir,read(dir,'production-state.json'));
  const index=stage==='draft'?1:3;
  assert(list.slice(0,index).every(g=>g.status==='approve'),'I03 Требуется предыдущее актуальное согласование');
  return list[index].revision;
}

export function buildPage(dir,stage,revision,notices=[]) {
  const draft=stage==='draft', base=draft?'draft/current/':'previews/';
  const audit=read(dir,'tutorial/'+stage+'-audit.json');
  const {sha256,reviewer,findings}=audit;
  assert(/^[a-f0-9]{64}$/.test(sha256),'I03 Неверная сумма MP4');
  const page=localFile(dir,'review.html');
  if (fs.existsSync(page)) {
    assert(fs.existsSync(localFile(dir,current)) && read(dir,current).html===hashFile(page) &&
      fs.readFileSync(page,'utf8').slice(0,128).includes('<!-- academy-review-v1 -->'),
      'I03 Сохраните авторский или изменённый review.html отдельно перед сборкой');
  }
  const doc=read(dir,'beats.json'), timeline=read(dir,base+'timeline.json');
  const previous=fs.existsSync(localFile(dir,baseline(stage)))?read(dir,baseline(stage)):null;
  const hashes=doc.beats.map((b,i)=>({id:b.id,sha256:digest([b,timeline.scenes[i],i])}));
  const scenes=doc.beats.map((b,i)=>{
    const s=timeline.scenes[i];
    assert((draft?s.id:s.beat_id)===b.id,'I03 Порядок сцен расходится с каноном');
    return {id:b.id,start:s.start,end:s.end,title:b.headline || b.purpose,narration:b.narration,
      visual:b.visual_intent,chapter:s.chapter || b.draft?.chapter || b.headline || b.purpose,
      changed:!!previous && previous.hashes[i]?.sha256!==hashes[i].sha256};
  });
  const removed=(previous?.hashes??[]).map(b=>b.id).filter(id=>!hashes.some(h=>h.id===id));
  const limitations=[...audit.limitations,...notices];
  if (draft) {
    const report=read(dir,base+'report.json');
    limitations.push('Черновая озвучка. Произношение чистовой записи проверяется отдельно.');
    if (report.provisional.length) limitations.push('Предварительный визуал в сценах '+report.provisional.join(', '));
  } else {
    for (const check of read(dir,base+'qa.json').checks.filter(c=>c.status==='warning'))
      limitations.push(check.detail || check.id);
  }
  if (previous && previous.sha256!==sha256)
    limitations.push('Метки изменений учитывают канон и таймлайн. Изменения оформления или микса могут затрагивать и другие сцены.');
  fs.mkdirSync(localFile(dir,'review-media'),{recursive:true});
  const video=media+sha256+'.mp4';
  const file=localFile(dir,video);
  if (!fs.existsSync(file)) {
    fs.copyFileSync(localFile(dir,audit.video),file,fs.constants.COPYFILE_EXCL|fs.constants.COPYFILE_FICLONE);
    if (hashFile(file)!==sha256) {
      fs.unlinkSync(file);
      throw Error('I03 MP4 изменился при копировании');
    }
  }
  assert(pageRevision(dir,stage)===revision,'I03 Изменилась редакция во время проверки');
  const gate=draft?'script':'preview';
  writeReviewPage(dir,{title:doc.project.title,stage,gate,revision,sha256,video,duration:timeline.duration,
    scenes,removed,previous:previous?.revision,limitations:[...new Set(limitations)],findings,reviewer});
  replace(dir,current,{stage,revision,sha256,html:hashFile(page),hashes});
  return {page,gate,revision,sha256,changed:scenes.filter(s=>s.changed).map(s=>s.id),removed};
}

// A build alone must never replace the comparison point for the next showing.
export function markPageShown(dir,args,record) {
  const [,stage,revision,sha256]=args;
  const saved=read(dir,current);
  assert(saved.stage===stage && saved.revision===revision && saved.sha256===sha256 &&
    hashFile(localFile(dir,'review.html'))===saved.html && hashFile(localFile(dir,media+sha256+'.mp4'))===sha256,
    'I03 Версия, страница или видео показа изменились');
  const event=record(dir,args);
  replace(dir,baseline(stage),saved);
  return event;
}
