import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {blank,decision,deny,episode,fillBrief,fillScript,get,put,review,revision,write} from './helpers/episode.mjs';
import {sampleRoute,prepareSpeech} from './helpers/tutorial.mjs';
import {checkRules,initTutorial,observe,routePlan,verifyRoute} from '../tools/episode/tutorial.mjs';
import {inspectSeries,measureGaps,readShots,reviewTemplate,verifyObservations} from '../tools/episode/tutorial-media.mjs';

function data(t) {
  const dir=blank(t);
  fillBrief(dir); fillScript(dir);
  const doc=get(dir,'beats.json');
  const proof=sampleRoute(dir,doc);
  put(dir,'tutorial/replay.json',proof);
  return {dir,doc,proof,plan:get(dir,'recording-plan.json'),brief:get(dir,'tutorial/brief.json')};
}
test('P01 requires the short path before brief and a complete proof before draft',t=>{
  const {dir,brief,proof}=data(t);
  put(dir,'tutorial/brief.json',{...brief,risk:''});
  assert.match(deny(dir,'ready','brief'),/P01/);
  put(dir,'tutorial/brief.json',brief);
  decision(dir,'brief'); episode(dir,'views'); review(dir,'technical');
  prepareSpeech(dir);
  episode(dir,'ready','draft');
  const before=revision(dir,'script');
  put(dir,'tutorial/replay.json',{...proof,actions:['initial','result']});
  assert.match(deny(dir,'ready','draft'),/P01/);
  assert.notEqual(before,revision(dir,'script'));
  episode(dir,'require','brief');
});

test('P01 rejects changed fixture, pin, start or missing action even when the outcome matches',async t=>{
  const {dir,doc,plan,brief,proof}=data(t);
  for(const partial of [{commit:'b'.repeat(40)},{fixture:{...plan.fixture,version:2}},
      {observations:[{id:'initial',sha256:'bad'},proof.observations[1]]},{actions:['initial','result']},{ok:false}]) {
    put(dir,'tutorial/replay.json',{...proof,...partial});
    assert.throws(()=>verifyRoute(dir,doc,plan,brief),/P01/);
  }
  put(dir,'tutorial/replay.json',proof);
  assert.throws(()=>verifyRoute(dir,doc,plan,{...brief,outcome:'executed'}),/P01/);
  doc.beats[0].academy.actions.splice(1,1);
  assert.throws(()=>verifyRoute(dir,doc,plan,brief),/скрытое/);
  await assert.rejects(observe({innerText:async()=>'different'},plan.steps[0]),/P01/);
  delete plan.steps[1].guide;
  assert.throws(()=>routePlan(plan,brief),/инструкции/);
  plan.steps[1].extra_reason='Требуется выбор при первом запуске';
  routePlan(plan,brief);
});

test('P02 all occurrences across new scenes, changed conditions, missing IDs and inherited revisions',t=>{
  const {dir,doc,plan}=data(t);
  const rule={id:'D1',reason:'Без лишнего пути',tests:[{scope:'all',excludes:'wrong-owner'}]};
  put(dir,'tutorial/rules.json',[rule]);
  const fresh=blank(t);
  initTutorial(fresh,dir);
  assert.equal(fs.existsSync(path.join(fresh,'tutorial/replay.json')),false);
  assert.deepEqual(get(fresh,'production-state.json').decisions,[]);
  doc.beats.push({...doc.beats[0],id:'b02',narration:'Wrong-owner'});
  assert.throws(()=>checkRules(fresh,doc,plan),/D1.*b02/);
  doc.beats[1].narration='Верный путь';
  assert.deepEqual(checkRules(fresh,doc,plan)[0].checked,['b01','b02']);
  put(fresh,'tutorial/rules.json',[]);
  assert.throws(()=>checkRules(fresh,doc,plan),/D1/);
  rule.tests=[{scope:['b02','b03'],contains:'путь'}];
  put(dir,'tutorial/rules.json',[rule]);
  assert.throws(()=>checkRules(dir,doc,plan),/область/);
});

test('P02 no hidden replacement, including after a correct first read',t=>{
  const {dir,doc,plan}=data(t);
  const {target,expect}=plan.steps[0];
  const metrics=get(dir,'metrics.json');
  metrics.defects=[{id:'D2',issue:'Без замены',regression:true,status:'resolved',detected_at_stage:3}];
  put(dir,'metrics.json',metrics);
  assert.throws(()=>checkRules(dir,doc,plan),/D2/);
  put(dir,'tutorial/rules.json',[{id:'D2',reason:'без замены',tests:[{step:'initial',target,expect,noFill:true}]}]);
  checkRules(dir,doc,plan);
  plan.steps.splice(1,0,{id:'edit',action:'fill',target,value:'new'});
  assert.throws(()=>checkRules(dir,doc,plan),/D2/);
  plan.steps.splice(1,1);
  plan.steps[0].expect.equals='other';
  assert.throws(()=>checkRules(dir,doc,plan),/D2/);
});

test('P03 counts real sound across a silent beat, changed gaps, lost voice and misplaced video',()=>{
  const pcm=new Float32Array(16000*6);
  pcm.fill(.2,0,16000);pcm.fill(.2,3*16000,4*16000);
  const scenes=[{id:'one',start:0,end:1,speech:.8},{id:'read',start:1,end:3,speech:0},
    {beat_id:'two',start:3,end:5,voice:{},recordings:[{start:4.2,end:4.9}]},
    {beat_id:'three',start:5,end:6,voice:{}}];
  const result=measureGaps(scenes,pcm,[{from:'one',to:'two',seconds:1}]);
  assert.deepEqual(result.long,[{from:'one',to:'two',at:1,seconds:2,draft:1,new_long:true}]);
  assert.deepEqual(result.silent,['three']);
  assert.equal(result.drift[0].id,'two');
  const shifted=measureGaps(scenes,pcm,[],[{}, {},{clicks:[{at:1.6}]}]);
  assert.deepEqual(shifted.drift[0].clicks,[4.6]);
  const jitter=measureGaps(scenes,pcm,[],[{}, {},{clicks:[{at:1.006}]}]);
  assert.deepEqual(jitter.drift,[]);
});

test('P02 handout changes invalidate technical review and script, never brief',t=>{
  const {dir}=data(t);
  put(dir,'tutorial/rules.json',[{id:'D3',reason:'Один источник',tests:[
    {file:'practice.md',contains:'primary'},{scope:['b01'],excludes:'incorrect'}
  ]}]);
  write(dir,'practice.md','primary');
  episode(dir,'views'); review(dir,'technical');
  const prior=['brief','script'].map(g=>revision(dir,g));
  const sha=episode(dir,'review-target','technical');
  write(dir,'practice.md','secondary');
  assert.match(deny(dir,'route'),/D3.*practice/);
  assert.equal(prior[0],revision(dir,'brief'));
  assert.notEqual(prior[1],revision(dir,'script'));
  assert.notEqual(sha,episode(dir,'review-target','technical'));
});

test('P04 counts targets, not layer names, checks all families and requires review against exact bytes',t=>{
  const dir=blank(t);
  const doc=get(dir,'beats.json');
  doc.beats=Array.from({length:6},(_,i)=>({...doc.beats[0],id:'b'+i,
    academy:{material:i===2?'code':'screen-recording'},draft:i===2?{terminal:{window:1}}:{}}));
  const scenes=doc.beats.map((b,i)=>({beat_id:b.id,start:i,end:i+1,accents:[{layer_id:'focus'}]}));
  const shots=doc.beats.map((b,i)=>({id:b.id,focus:i===2?null:[0,0,.5,.5]}));
  write(dir,'composition/scene.js','const shots='+JSON.stringify(shots)+'; throw Error("not executable");');
  const visual=inspectSeries(doc,scenes,readShots(path.join(dir,'composition')));
  assert.equal(visual.effects.marked.length,5);
  assert.equal(visual.effects.longest.length,3);
  assert.equal(visual.effects.areas[0].outside,.75);
  assert.deepEqual(visual.families.terminal,['b2']);
  const report={stage:'preview',sha256:'film-1',audio:{silent:[],drift:[],long:[{from:'a',to:'b'}]},visual};
  const receipt=reviewTemplate(report);
  assert.throws(()=>verifyObservations(report,receipt,false),/gap:a→b.*design:terminal.*repeated-effects/);
  for (const k in receipt.notes) receipt.notes[k]='Проверено на тестовой паре '+k;
  verifyObservations(report,receipt,false);
  assert.throws(()=>verifyObservations({...report,sha256:'film-2'},receipt,false),/устарела/);
  scenes[1].subtitles=[{id:'track'}];
  shots[0].detail='E24 · Запуск';
  report.visual=inspectSeries(doc,scenes,shots);
  assert.throws(()=>verifyObservations(report,receipt,false),/номер/);
  delete shots[0].detail;
  report.visual=inspectSeries(doc,scenes,shots);
  assert.throws(()=>verifyObservations(report,receipt,false),/Субтитры/);
  const plain=inspectSeries(doc,scenes,shots.map(({id})=>({id})));
  assert.equal(plain.effects.marked.length,0);
  assert.equal(inspectSeries(doc,scenes,null).effects,null);
});
