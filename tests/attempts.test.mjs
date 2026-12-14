import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, episode, get, put, write } from './helpers/episode.mjs';
import { attemptsCommand, beginAttempt, finishAttempt, inheritAttempts, validateAttempts } from '../tools/episode/attempts.mjs';
import { hashFile } from '../tools/episode/files.mjs';
import { gates } from '../tools/episode/gates.mjs';
import { initTutorial } from '../tools/episode/tutorial.mjs';

const sha = (dir,name)=>hashFile(path.join(dir,name));
const status = dir=>gates(dir,get(dir,'production-state.json'));
const journal = (dir,...args)=>attemptsCommand(dir,args);
function tutorial(t) {
  const dir=blank(t);
  initTutorial(dir);
  return dir;
}

function draft(dir) {
  const dirName='draft/current/';
  fs.mkdirSync(path.join(dir,dirName,'audio'),{recursive:true});
  write(dir,dirName+'animatic.mp4','draft');
  put(dir,dirName+'timeline.json',{scenes:[{id:'b1'},{id:'b2'}]});
  put(dir,dirName+'audio/manifest.json',{takes:[{reused:true},{reused:false}]});
  const sha256=Object.fromEntries(['timeline.json','animatic.mp4','audio/manifest.json'].map(n=>[n,sha(dir,dirName+n)]));
  put(dir,dirName+'report.json',{sha256,changes:{changed:['b1'],regenerated:1,reused_fraction:0.5}});
  const handle=beginAttempt(dir,'draft');
  handle.rendered=true;
  return finishAttempt(handle);
}

test('I04 · прерванный рендер, кэш, показ и выпуск учитываются отдельно',t=>{
  const dir=tutorial(t);
  const started=beginAttempt(dir,'draft');
  started.rendered=true;
  assert.equal(validateAttempts(dir).renders,1);
  assert.equal(validateAttempts(dir).pending,1);
  finishAttempt(started,{failed:true});
  const first=draft(dir);
  const cached=finishAttempt(beginAttempt(dir,'draft'),{reused:true});
  assert.equal(cached.parent_sha256,first.sha256);
  const before=status(dir);
  const rev=before.find(g=>g.gate==='script').revision;
  assert.throws(()=>journal(dir,'shown','draft',rev,'0'.repeat(64)),/другой версии/);
  assert.throws(()=>journal(dir,'shown','draft','f'.repeat(64),first.sha256),/другой версии/);
  journal(dir,'shown','draft',rev,first.sha256);
  assert.deepEqual(status(dir),before);
  write(dir,'previews/preview.mp4','ready');
  put(dir,'previews/timeline.json',{scenes:[{beat_id:'b1'}]});
  const sha256=sha(dir,'previews/preview.mp4');
  put(dir,'previews/qa.json',{preview_sha256:sha256,timeline_sha256:sha(dir,'previews/timeline.json')});
  const preview=finishAttempt(beginAttempt(dir,'preview'),{rendered:true});
  assert.equal(preview.parent_sha256,first.sha256);
  write(dir,'final/final.mp4','ready');
  put(dir,'final/release.json',{sha256,preview_sha256:sha256});
  const copy=finishAttempt(beginAttempt(dir,'final'));
  assert.equal(copy.parent_sha256,preview.sha256);
  const result=journal(dir);
  assert.equal(result.renders,3);
  assert.equal(result.failed,1);
  assert.equal(result.showings,1);
  assert.equal(result.cache_hits,1);
  assert.equal(result.draft_voice_generated,1);
  assert.equal(result.draft_voice_reused,1);
  assert.equal(result.draft_regenerations,1);
  assert.equal(result.final_copies,1);
});

test('I04 · атрибуция ссылается на найденный дефект, повторный показ не создаёт ещё одну находку',t=>{
  const dir=tutorial(t);
  const attempt=draft(dir);
  const next=finishAttempt(beginAttempt(dir,'draft'),{reused:true});
  assert.equal(journal(dir).reason_fraction,0);
  assert.throws(()=>journal(dir,'attribute',attempt.id,'correction','agent','D1'),/Нет такой/);
  put(dir,'tutorial/draft-audit.json',{findings:[{id:'D1',text:'частная формулировка'}]});
  const before=status(dir);
  journal(dir,'attribute',attempt.id,'correction','agent','D1','b1,b2');
  assert.equal(journal(dir).reason_fraction,0.5);
  assert.throws(()=>journal(dir,'attribute',next.id,'retry','author','D1'),/Разные первые/);
  journal(dir,'attribute',next.id,'retry','agent','D1');
  assert.equal(journal(dir).first_by.agent,1);
  assert.deepEqual(status(dir),before);
  const other=tutorial(t);
  inheritAttempts(other,dir);
  assert.deepEqual(journal(other),journal(dir));
  assert.doesNotMatch(JSON.stringify(get(other,'metrics.json')),/частная формулировка/);
  const metrics=get(other,'metrics.json');
  metrics.attempts.summary.renders=90;
  put(other,'metrics.json',metrics);
  assert.throws(()=>validateAttempts(other),/Сводка/);
});

test('I04 · стоимость только по совпавшей квитанции, повтор импорта не списывается',t=>{
  const dir=tutorial(t);
  const audio='audio/test.wav';
  write(dir,audio,'test');
  const generation_id='private-id';
  put(dir,'audio/manifest.json',{takes:[{beatId:'b1',path:audio,audioSha256:sha(dir,audio),provider:'file',
    parameters:{generation_id,synthesisText:'закрытая реплика'}}]});
  const take=()=>finishAttempt(beginAttempt(dir,'voice',{beat:'b1'}));
  const original=take();
  assert.equal(journal(dir).credits,'unknown');
  put(dir,'receipt.json',{generation_id:'mistake',credits:18});
  assert.throws(()=>journal(dir,'receipt',original.id,'receipt.json'),/Сверьте/);
  put(dir,'receipt.json',{generation_id,credits:18});
  journal(dir,'receipt',original.id,'receipt.json');
  const second=take();
  assert.equal(second.reused,true);
  assert.throws(()=>journal(dir,'receipt',second.id,'receipt.json'),/кэш/);
  assert.equal(journal(dir).paid_receipts,1);
  assert.equal(journal(dir).credits,18);
  assert.doesNotMatch(JSON.stringify(get(dir,'metrics.json')),/private-id|закрытая реплика/);
});

test('I04 · другой монтаж того же оригинала сохраняет единственную квитанцию',t=>{
  const dir=tutorial(t);
  const name='audio/part.wav';
  const generation_id='sample', originalSha256='c'.repeat(64);
  for (const beatId of ['b01','b02']) {
    write(dir,name,beatId);
    put(dir,'audio/manifest.json',{takes:[{beatId,path:name,audioSha256:sha(dir,name),provider:'file',
      parameters:{generation_id,sourceSha256:originalSha256}}]});
    const attempt=beginAttempt(dir,'voice',{beat:beatId});
    finishAttempt(attempt,beatId==='b01'?{receipt:{generation_id,credits:21,originalSha256}}:{});
  }
  assert.equal(journal(dir).credits,21);
  assert.equal(journal(dir).voice_reused,1);
});

test('I04 · репетиция отделена от дубля, повтор плана считается пересъёмкой',t=>{
  const dir=tutorial(t);
  const actions=['locate'];
  put(dir,'recording-plan.json',{steps:[{id:actions[0]}]});
  put(dir,'tutorial/replay.json',{ok:true,actions});
  finishAttempt(beginAttempt(dir,'rehearse'));
  finishAttempt(beginAttempt(dir,'capture'),{failed:true});
  write(dir,'recordings/capture.webm','screen');
  put(dir,'recordings/capture.json',{ok:true,actions,files:{'capture.webm':sha(dir,'recordings/capture.webm')}});
  finishAttempt(beginAttempt(dir,'capture'),{file:'recordings/capture.json'});
  assert.equal(journal(dir).screen_retakes,1);
  assert.equal(journal(dir).capture_attempts,2);
  assert.equal(journal(dir).rehearsals,1);
});

test('I04 · архив остаётся неизменным, конкурирующая запись не затирает журнал',t=>{
  const dir=blank(t);
  const before=sha(dir,'metrics.json');
  finishAttempt(beginAttempt(dir,'preview'));
  assert.equal(validateAttempts(dir),undefined);
  initTutorial(dir);
  fs.mkdirSync(path.join(dir,'.attempts-lock'));
  assert.throws(()=>beginAttempt(dir,'preview'),/EEXIST/);
  assert.equal(sha(dir,'metrics.json'),before);
});

test('I04 · CLI показывает долю уникальных исходников, сохранившихся между preview',t=>{
  const dir=tutorial(t);
  const preview=hashes=>{
    write(dir,'previews/preview.mp4',hashes.join(''));
    const assets=hashes.map(h=>({sha256:h.repeat(64)}));
    put(dir,'previews/timeline.json',{scenes:[{beat_id:'b01',assets}]});
    put(dir,'previews/qa.json',{preview_sha256:sha(dir,'previews/preview.mp4'),
      timeline_sha256:sha(dir,'previews/timeline.json')});
    return finishAttempt(beginAttempt(dir,'preview'),{rendered:true});
  };
  const first=preview(['1','2']);
  assert.equal(journal(dir).preview_reused_fraction,'unknown');
  const second=preview(['1','3','3']);
  assert.equal(second.parent_sha256,first.sha256);
  episode(dir,'attempts','attribute',second.id,'correction','qa','-','b01');
  const result=JSON.parse(episode(dir,'attempts','summary'));
  assert.equal(result.preview_reused_fraction,0.5);
  assert.equal(result.reason_fraction,0.5);
});
