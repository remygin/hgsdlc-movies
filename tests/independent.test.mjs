import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {blank,decision,fillBrief,fillScript,get,put,revision,write} from './helpers/episode.mjs';
import {answerAudit,sampleRoute} from './helpers/tutorial.mjs';
import {inheritAudits,prepareAudit,verifyAudit} from '../tools/episode/independent.mjs';
import {scriptContext} from '../tools/episode/gates.mjs';
import {buildPage,inheritBaselines,markPageShown} from '../tools/episode/showcase.mjs';
import {hashFile} from '../tools/episode/files.mjs';

const file='tutorial/draft-audit.json';
function fixture(t) {
  const dir=fs.realpathSync(blank(t));
  fillScript(dir); fillBrief(dir);
  const doc=get(dir,'beats.json');
  put(dir,'tutorial/replay.json',sampleRoute(dir,doc));
  decision(dir,'brief');
  const plan=get(dir,'recording-plan.json');
  const target={css:'output'};
  const checkpoint=(id,phase)=>({id,action:'wait',target,expect:{phase,read:'text',equals:'Сохранено'}});
  plan.steps.splice(2,0,checkpoint('save','saved'),{...plan.steps[1],id:'return'},checkpoint('back','reopened'));
  put(dir,'recording-plan.json',plan);
  doc.beats=plan.steps.map(({id},i)=>({...doc.beats[0],id:'b0'+(i+1),academy:{...doc.beats[0].academy,actions:[id]}}));
  put(dir,'beats.json',doc);
  fs.mkdirSync(path.join(dir,'draft/current'),{recursive:true});
  const scenes=doc.beats.map((b,i)=>({id:b.id,start:i*3,end:i*3+3}));
  put(dir,'draft/current/timeline.json',{duration:18,scenes});
  put(dir,'draft/current/report.json',{provisional:[]});
  write(dir,'draft/current/animatic.mp4','sample');
  const report={stage:'draft',sha256:hashFile(path.join(dir,'draft/current/animatic.mp4')),audio:{long:[],drift:[]}};
  prepareAudit(dir,report);
  return {dir,report};
}

test('I02 · переход охватывает сохранение и повторное открытие, самопроверка и пустые результаты отклоняются',t=>{
  const {dir,report}=fixture(t);
  const inputs=scriptContext(dir).inputs;
  const before=revision(dir,'script');
  const receipt=answerAudit(dir,'draft');
  assert.equal(receipt.transitions[0].start,0);
  assert.ok(receipt.transitions[0].end>=15);
  assert.notEqual(before,revision(dir,'script'));
  assert.equal(scriptContext(dir).inputs,inputs);
  prepareAudit(dir,report);
  assert.deepEqual(verifyAudit(dir,report),receipt);
  for (const fields of [{reviewer:'  ИСПОЛНИТЕЛЬ   ФИКСТУРЫ '},{transitions:[]},
    {transitions:receipt.transitions.map(t=>({...t,observed:''}))},{sha256:'f'.repeat(64)}]) {
    put(dir,file,{...receipt,...fields});
    assert.throws(()=>verifyAudit(dir,report),/I02/);
  }
});

test('I02 · новое видео требует прежний ID, точную сцену, автора находки и независимое подтверждение',t=>{
  const {dir,report}=fixture(t);
  const receipt=answerAudit(dir,'draft');
  const issue={id:'r01',beat:'b02',at:4,status:'open',severity:'blocker',issue:'Пропущено сохранение',owner:receipt.maker,foundBy:receipt.reviewer};
  receipt.findings=[issue];
  put(dir,file,receipt);
  assert.throws(()=>verifyAudit(dir,report),/блокирующее/);
  const copy=blank(t);
  fs.mkdirSync(path.join(copy,'tutorial'));
  inheritAudits(copy,dir);
  assert.deepEqual(get(copy,'tutorial/draft-audits/000001.json').findings,[issue]);
  const next={...report,sha256:'e'.repeat(64)};
  assert.throws(()=>verifyAudit(dir,next),/Устарело/);
  prepareAudit(dir,next);
  const fixed=answerAudit(dir,'draft');
  assert.equal(fixed.findings[0].id,issue.id);
  const valid={...issue,status:'resolved',verifiedBy:fixed.reviewer,resolution:'Добавлена кнопка',recheck:'После открытия значение осталось'};
  for (const findings of [[],[{...valid,beat:'b01',at:1}],[{...valid,at:6}],[{...valid,verifiedBy:issue.owner}],
    [{...valid,foundBy:'другой'}],[{...valid,recheck:''}]]) {
    put(dir,file,{...fixed,findings});
    assert.throws(()=>verifyAudit(dir,next),/I02/);
  }
  put(dir,file,{...fixed,findings:[valid]});
  verifyAudit(dir,next);
  prepareAudit(dir,{...report,sha256:'d'.repeat(64)});
  assert.equal(get(dir,file).findings.length,0);
});

test('I02 · незакрытое предупреждение аниматика передаётся на проверку preview',t=>{
  const {dir,report}=fixture(t);
  const audit=answerAudit(dir,'draft');
  audit.findings.push({id:'s01',severity:'warning',status:'open',issue:'Мелкая надпись',beat:'b02',
    at:4,foundBy:audit.reviewer,owner:audit.maker});
  put(dir,file,audit);
  verifyAudit(dir,report);
  const {scenes}=get(dir,'draft/current/timeline.json');
  put(dir,'previews/timeline.json',{scenes:scenes.map(({id,...s})=>({...s,beat_id:id}))});
  const preview={...report,stage:'preview'};
  prepareAudit(dir,preview);
  const next=answerAudit(dir,'preview');
  assert.equal(next.findings[0].id,'s01');
  assert.equal(next.findings[0].at,null);
  assert.throws(()=>verifyAudit(dir,preview),/секунду/);
  next.findings[0].at=4.5;
  put(dir,'tutorial/preview-audit.json',next);
  verifyAudit(dir,preview);
});

test('I03 · ручная страница защищена, изменения считаются от показа, копия привязана к SHA',t=>{
  const {dir}=fixture(t);
  answerAudit(dir,'draft');
  const build=()=>buildPage(dir,'draft',revision(dir,'script'));
  write(dir,'review.html','Страница автора');
  assert.throws(build,/авторский/);
  assert.equal(fs.readFileSync(path.join(dir,'review.html'),'utf8'),'Страница автора');
  fs.unlinkSync(path.join(dir,'review.html'));
  const first=build();
  const shown=()=>markPageShown(dir,['shown','draft',first.revision,first.sha256],()=>true);
  assert.equal(fs.existsSync(path.join(dir,'review-media/draft-shown.json')),false);
  assert.equal(shown(),true);
  const copy=blank(t);
  inheritBaselines(copy,dir);
  assert.equal(get(copy,'review-media/draft-shown.json').revision,first.revision);
  const doc=get(dir,'beats.json');
  doc.beats[0].narration='Изменённая реплика';
  doc.beats.pop();
  put(dir,'beats.json',doc);
  const timeline=get(dir,'draft/current/timeline.json');
  timeline.scenes.pop();
  put(dir,'draft/current/timeline.json',timeline);
  for(let i=0;i<2;i++) {
    const next=build();
    assert.deepEqual(next.changed,['b01']);
    assert.deepEqual(next.removed,['b06']);
  }
  assert.throws(shown,/I03/);
  write(dir,'review-media/'+first.sha256+'.mp4','подмена');
  assert.throws(build,/SHA-256/);
});
