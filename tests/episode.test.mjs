import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { blank,cli,decision,deny,episode,fillBrief,get,prepared,put,root,temp,write,legacyScript,revision,review } from './helpers/episode.mjs';

for (const [mode,arc] of Object.entries({trailer:'bab',explainer:'how_it_works',tutorial:'how_it_works','case-study':'man_in_hole'})) {
  test('new '+mode+' from normal CLI, projections and overwrite guard',t=>{
    const workspace=temp(t);
    for(const dir of ['tools','contracts','templates','voiceover']) fs.cpSync(path.join(root,dir),path.join(workspace,dir),{recursive:true});
    fs.symlinkSync(path.join(root,'node_modules'),path.join(workspace,'node_modules'),'dir');
    fs.mkdirSync(path.join(workspace,'episodes'));
    const id='EP-501-check';
    const args=['new',id,mode];
    cli('tools/episode/episode.mjs',args,{cwd:workspace});
    const dir=path.join(workspace,'episodes',id);
    assert.deepEqual(get(dir,'beats.json').academy,{mode,arc});
    const metrics=get(dir,'metrics.json');
    assert.ok(Number.isFinite(Date.parse(metrics.started_at)));
    assert.equal(metrics.elevenlabs_credits,'unknown');
    for(const name of ['script.md','narration.md','storyboard.md']) assert.ok(fs.statSync(path.join(dir,name)).size);
    episode(dir,'validate'); deny(dir,'ready','brief');
    cli('tools/episode/episode.mjs',args,{cwd:workspace,ok:false});
    assert.deepEqual(get(dir,'metrics.json'),metrics);
    assert.deepEqual(get(dir,'production-state.json').decisions,[]);
    if (mode==='tutorial') {
      fillBrief(dir);
      assert.match(deny(dir,'ready','brief'),/P01/);
      const rule={id:'D1',reason:'Убрать лишнюю команду',tests:[{scope:'all',excludes:'extra-command'}]};
      put(dir,'tutorial/rules.json',[rule]);
      const next=['new',id+'-v2',mode];
      assert.match(cli('tools/episode/episode.mjs',next,{cwd:workspace,ok:false}),/--from/);
      cli('tools/episode/episode.mjs',[...next,'--from',dir],{cwd:workspace});
      assert.deepEqual(get(dir+'-v2','tutorial/rules.json'),[rule]);
      assert.deepEqual(get(dir+'-v2','production-state.json').decisions,[]);
    } else assert.equal(fs.existsSync(path.join(dir,'tutorial')),false);
  });
}
const asset={id:'a1',beat_id:'b01',path:'assets/a.bin',status:'planned'};
const layer={id:'title',role:'label',asset_kind:'text',motion:'static',z:1};
const invalid = [
  ['schema version','beats.json',d=>d.schema_version=1],
  ['mode','beats.json',d=>d.academy.mode='vlog'],
  ['unknown narrative arc','beats.json',d=>d.academy.arc='unknown'],
  ['fps','beats.json',d=>d.project.fps=0],
  ['negative duration','beats.json',d=>d.beats[0].duration=-1],
  ['inconsistent target duration','beats.json',d=>d.project.target_duration=70],
  ['empty beat list','beats.json',d=>d.beats=[]],
  ['missing purpose','beats.json',d=>delete d.beats[0].purpose],
  ['invalid beat id','beats.json',d=>d.beats[0].id=' '],
  ['duplicate beat','beats.json',d=>d.beats.push(d.beats[0])],
  ['duplicate layer','beats.json',d=>d.beats[0].layers=[layer,layer]],
  ['invalid stacking order','beats.json',d=>d.beats[0].layers=[{...layer,z:'front'}]],
  ['silent beat without intent','beats.json',d=>delete d.beats[0].silent_purpose],
  ['claim not in registry','beats.json',d=>d.beats[0].academy.claims=['unknown']],
  ['action not in plan','beats.json',d=>d.beats[0].academy.actions=['unknown']],
  ['artifact not in manifest','beats.json',d=>d.beats[0].academy.artifacts=['unknown']],
  ['asset on absent layer','assets.json',d=>d.assets.push({...asset,layer_id:'unknown'})],
  ['asset on absent beat','assets.json',d=>d.assets.push({...asset,beat_id:'unknown'})],
  ['duplicate asset ID','assets.json',d=>d.assets.push(asset,asset)],
  ['parent path','assets.json',d=>d.assets.push({...asset,path:'../outside.wav'})],
  ['absolute path','assets.json',d=>d.assets.push({...asset,path:'/tmp/demo.wav'})],
  ['unnamed traversal','assets.json',d=>d.assets.push({...asset,path:'assets/./a.bin'})],
  ['asset outside production directories','assets.json',d=>d.assets.push({...asset,path:'brief.md'})],
  ['ready asset missing','assets.json',d=>d.assets.push({...asset,status:'ready',license_note:'test',source:'test'})],
  ['unknown asset state','assets.json',d=>d.assets.push({...asset,status:'done'})],
  ['confirmed claim missing locator','sources.json',d=>d.claims.push({id:'c1',statement:'Проверка',kind:'confirmed',evidence:[{source:'fixture',revision:'a'}]})],
  ['duplicate claim IDs','sources.json',d=>{const c={id:'c1',statement:'Оценка',kind:'assumption',evidence:[]};d.claims.push(c,c);}],
  ['bad recording action','recording-plan.json',d=>d.steps=[{id:'one',action:'missing',target:{css:'body'}}]],
  ['duplicate recording action ID','recording-plan.json',d=>{const s={id:'step',action:'wait',target:{css:'body'}};d.steps=[s,s];}],
  ['external start URL','recording-plan.json',d=>d.path='https://invalid.example/'],
  ['state with malformed decision','production-state.json',d=>d.decisions=[{gate:'brief',decision:'approve'}]],
];
for (const [label,name,edit] of invalid) test(label,t=>{
  const dir=blank(t); const data=get(dir,name); edit(data); put(dir,name,data);
  deny(dir,'validate');
});
test('a reply is bound to the displayed revision and cannot be replayed',t=>{
  const dir=blank(t); fillBrief(dir);
  const status=()=>JSON.parse(episode(dir,'status','--json'));
  const [brief,script]=status();
  assert.equal(brief.status,'pending');
  assert.match(brief.digest,/^[0-9a-f]{64}$/);
  const args=['decide','brief','approve','Тест','Ответ для одноразовой фикстуры','--expect'];
  const copy=blank(t); fillBrief(copy);
  const [other]=JSON.parse(episode(copy,'status','--json'));
  assert.equal(brief.digest,other.digest);
  assert.notEqual(brief.revision,other.revision);
  assert.match(deny(copy,...args,brief.revision),/ревизию/);
  assert.deepEqual(get(copy,'production-state.json').decisions,[]);
  fs.appendFileSync(path.join(dir,'brief.md'),'\nДополнительное ограничение.\n');
  assert.match(deny(dir,...args,brief.revision),/ревизию/);
  assert.equal(get(dir,'production-state.json').decisions.length,0);
  const revision=status()[0].revision;
  deny(dir,...args);
  episode(dir,...args,revision);
  assert.equal(status()[0].status,'approve');
  assert.notEqual(status()[1].revision,script.revision);
  assert.match(deny(dir,...args,revision),/ревизию/);
  assert.equal(get(dir,'production-state.json').decisions.length,1);
});
test('local measurements preserve all revisions and legacy episodes need no migration',t=>{
  const dir=prepared(t);
  decision(dir,'brief');
  const before=episode(dir,'status','--json');
  const data=get(dir,'metrics.json');
  const update=change=>put(dir,'metrics.json',{...data,...change});
  const defect={id:'D1',detected_at_stage:4,issue:'Ошибка титра',status:'resolved'};
  update({defects:[{...defect,kind:'visual',detected_in:'animatic'}],elevenlabs_credits:0,production_voice_credits:0,
    first_animatic_minutes:35.5,animatic_iterations:2,changed_speech_blocks:1,animatic_reused_fraction:.5,
    animatic_comments:1,draft_regenerations:1});
  episode(dir,'validate'); episode(dir,'require','brief');
  assert.equal(episode(dir,'status','--json'),before);
  for (const change of [{animatic_reused_fraction:1.2},{animatic_iterations:.5},{production_voice_credits:-1},
    {defects:[{...defect,detected_in:'unverified'}]},{renders:-1},{screen_retakes:1.5},{final_seconds:0},{defects:[defect,defect]},
    {started_at:'2026-02-31T12:00:00Z'},
    {defects:[{...defect,detected_at_stage:10}]},{started_at:'2026-02-01T10:00:00Z',accepted_at:'2026-01-01T10:00:00Z'}]) {
    update(change); deny(dir,'validate');
  }
  fs.unlinkSync(path.join(dir,'metrics.json'));
  episode(dir,'validate'); assert.equal(episode(dir,'status','--json'),before);
});
test('asset symlink cannot escape its episode',t=>{
  const dir=blank(t);fs.symlinkSync(dir,path.join(dir,'assets','outside'));
  put(dir,'assets.json',{schema_version:2,assets:[{...asset,path:'assets/outside/brief.md'}]});
  deny(dir,'validate');
});
for(const name of ['script.md','narration.md','storyboard.md']) test('generated view drift: '+name,t=>{
  const dir=blank(t); write(dir,name,'Ручная правка'); deny(dir,'validate');
  episode(dir,'views'); episode(dir,'validate');
});
for(const gate of ['script','visual','preview']) test('cannot jump directly to '+gate,t=>{
  const dir=blank(t); assert.match(deny(dir,'decide',gate,'approve','test','synthetic','--expect',revision(dir,gate)),/предыдущее/);
  assert.equal(get(dir,'production-state.json').decisions.length,0);
});
test('structural validity, readiness and actual approval are independent',t=>{
  const dir=blank(t); episode(dir,'validate'); deny(dir,'ready','brief');
  assert.match(deny(dir,'decide','brief','approve','test','synthetic','--expect',revision(dir,'brief')),/раздел|Заполните/); fillBrief(dir); episode(dir,'ready','brief');
  deny(dir,'require','brief'); decision(dir,'brief'); episode(dir,'require','brief');
});
for(const outcome of ['rework','reject']) test(outcome+' invalidates downstream and survives restart',t=>{
  const dir=prepared(t);
  decision(dir,'brief');legacyScript(dir);decision(dir,'visual');episode(dir,'require','visual');
  decision(dir,'script',outcome);episode(dir,'require','brief');deny(dir,'require','script');deny(dir,'require','visual');
  assert.equal(get(dir,'production-state.json').decisions.at(-1).decision,outcome);
  assert.equal(JSON.parse(episode(dir,'status','--json'))[1].status,outcome);
  deny(dir,'ready','script');deny(dir,'require','visual');
});
test('changed script invalidates decisions and requires new review, even after views',t=>{
  const dir=prepared(t); decision(dir,'brief');legacyScript(dir);decision(dir,'visual');
  const doc=get(dir,'beats.json');doc.beats[0].narration='Тест изменён.';put(dir,'beats.json',doc);
  deny(dir,'validate');episode(dir,'views');episode(dir,'require','brief');deny(dir,'require','script');deny(dir,'require','visual');deny(dir,'ready','script');
});
for(const name of ['research.md','technical-review.md','technical-review.json','platform-lock.json']) test('missing required '+name,t=>{
  const dir=prepared(t); fs.unlinkSync(path.join(dir,name));deny(dir,'ready','script');
});
for(const [label,edit] of [
  ['incomplete checks',r=>r.checks.pop()], ['negative check',r=>r.checks[0].status='fail'],
  ['empty evidence',r=>r.checks[0].evidence=' '],['open blocker',r=>r.findings=[{id:'f',severity:'blocker',status:'open',note:'Тест'}]],
  ['wrong subject',r=>r.subject_sha256='0'.repeat(64)]
]) test('technical review: '+label,t=>{
  const dir=prepared(t);const r=get(dir,'technical-review.json');edit(r);put(dir,'technical-review.json',r);deny(dir,'ready','script');
});
test('changing product pin invalidates reviewed script',t=>{
  const dir=prepared(t);decision(dir,'brief');legacyScript(dir);
  const lock=get(dir,'platform-lock.json');lock.commit='c'.repeat(40); lock.history.push({...lock.history[0],commit:lock.commit});put(dir,'platform-lock.json',lock);
  deny(dir,'require','script');deny(dir,'ready','script');
});
test('a released video cannot be created on an unapproved episode',t=>{
  const dir=prepared(t);cli('tools/episode/render.mjs',['final',dir],{ok:false});
  assert.equal(fs.existsSync(path.join(dir,'final','final.mp4')),false);
});
test('legacy timing cannot refer to an absent beat when no voice manifest is available',t=>{
  const dir=blank(t);
  fs.unlinkSync(path.join(dir,'audio/manifest.json'));
  put(dir,'audio/timing.json',{unknown:2});
  assert.match(deny(dir,'validate'),/длительность/);
});

test('all four formats need a full draft, even with a current review and a brief',t=>{
  for (const [mode,arc] of [['tutorial','timeline'],['explainer','how_it_works'],['case-study','timeline'],['trailer','hook_payoff']]) {
    const dir=prepared(t);
    const doc=get(dir,'beats.json');
    doc.academy={mode,arc};
    doc.beats[0].narration='Проверим, как выглядит заголовок.';
    put(dir,'beats.json',doc);episode(dir,'views');review(dir,'technical');
    decision(dir,'brief');episode(dir,'ready','draft');
    assert.match(deny(dir,'ready','script'),/полного аниматика/);
    assert.match(deny(dir,'decide','script','approve','Тест','Ответ','--expect',revision(dir,'script')),/полного аниматика/);
    assert.equal(get(dir,'production-state.json').decisions.length,1);
  }
});
test('a tutorial has a direct opening, verified stills and checked display copy',t=>{
  const dir=prepared(t);
  const doc=get(dir,'beats.json'), b=doc.beats[0];
  const check=()=>{put(dir,'beats.json',doc);episode(dir,'views');review(dir,'technical');return deny(dir,'ready','draft');};
  b.purpose='Hook';assert.match(check(),/практической задачи/);
  b.purpose='Проверим статус'; b.draft={detail:'ИИ проверяет статус'};
  assert.match(check(),/→ AI/);
  b.draft={frame:{path:'research/still.png',sha256:'c'.repeat(64),claim:'ui'}};
  assert.match(check(),/подтверждения/);
  b.draft.frame.path='research/../outside.png';
  b.academy.claims=['ui'];
  put(dir,'sources.json',{claims:[{id:'ui',kind:'demo',statement:'Тестовый кадр',
    evidence:[{source:'Тест',locator:'UI',revision:get(dir,'platform-lock.json').commit}]}]});
  assert.match(check(),/вне эпизода/);
});
test('optional viewing copy preserves a legacy approval and protects new replies',t=>{
  const dir=prepared(t);
  decision(dir,'brief');legacyScript(dir);decision(dir,'visual');
  const status=()=>JSON.parse(episode(dir,'status','--json'));
  const before=status();
  fs.mkdirSync(path.join(dir,'draft/current'),{recursive:true});
  write(dir,'draft/current/animatic.mp4','test receipt');
  const after=status();
  assert.deepEqual(after.map(g=>g.digest),before.map(g=>g.digest));
  assert.notEqual(after[1].revision,before[1].revision);
  episode(dir,'require','visual');
  assert.match(deny(dir,'decide','script','rework','Тест','Ответ','--expect',before[1].revision),/ревизию/);
  assert.match(deny(dir,'decide','script','approve','Тест','Ответ','--expect',after[1].revision),/уже согласован/);
  decision(dir,'script','rework');assert.equal(status()[1].status,'rework');
  deny(dir,'ready','script');
});
