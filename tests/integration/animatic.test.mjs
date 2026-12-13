import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {blank,cli,decision,deny,episode,fillBrief,fillScript,get,put,review,revision} from '../helpers/episode.mjs';
import {hashFile} from '../../tools/episode/files.mjs';
import {probe} from '../../tools/episode/timeline.mjs';

test('Tutorial from direct opening through two local spoken cuts and revision-bound approval',t=>{
  const dir=fs.realpathSync(blank(t));
  fillBrief(dir); fillScript(dir);
  const doc=get(dir,'beats.json');
  const a=doc.beats[0];
  Object.assign(a,{headline:'Проверяем титр',purpose:'Проверка титра',narration:'Проверим, как выглядит титр.',transition:'slide',duration:1});
  delete a.silent_purpose;
  const b={...a,id:'b02',headline:'Цвет и размер',narration:'Сначала выберем цвет. Затем проверим размер.',
    draft:{labels:['Цвет','Размер'],hold:.4},academy:{...a.academy,material:'diagram'}};
  fs.mkdirSync(path.join(dir,'research'));
  const still=path.join(dir,'research','sample.png');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=s=1280x720','-frames:v','1',still]);
  put(dir,'sources.json',{claims:[{id:'sample',kind:'demo',statement:'Цветовая шкала одноразовой фикстуры.',
    evidence:[{source:'Локальный тест',locator:'research/sample.png',revision:get(dir,'platform-lock.json').commit}]}]});
  const c={...a,id:'b03',headline:'Результат',narration:'',silent_purpose:'Чтение титра',
    academy:{...a.academy,material:'screenshot',claims:['sample']},
    draft:{frame:{path:'research/sample.png',claim:'sample',sha256:hashFile(still)},focus:[.1,.1,.4,.6],
      label:'Тестовая шкала',chapter:b.headline}};
  doc.beats=[a,b,c];
  doc.project.target_duration=3;
  const update=()=>{put(dir,'beats.json',doc);episode(dir,'views');review(dir,'technical');};
  update();
  const run=(args,ok=true)=>cli('tools/episode/render.mjs',args,{ok});
  const sample=(ok=true)=>cli('voiceover/voice.mjs',[dir,'b01','draft'],{ok});
  const blocked=()=>{
    cli('voiceover/voice.mjs',[dir,'b01','production','missing.json'],{ok:false});
    cli('voiceover/voice.mjs',[dir,'b01','local'],{ok:false});
    run(['preview',dir],false);run(['final',dir],false);
    assert.deepEqual(get(dir,'audio/manifest.json').takes,[]);
    for (const name of ['previews/preview.mp4','final/final.mp4']) assert.ok(!fs.existsSync(path.join(dir,name)));
  };
  sample(false);run(['draft',dir],false);
  assert.ok(!fs.existsSync(path.join(dir,'draft')));
  decision(dir,'brief');
  episode(dir,'ready','draft');
  assert.match(deny(dir,'ready','script'),/аниматик/);
  const voice=JSON.parse(sample().split('\n')[0]);
  assert.ok(voice.file.startsWith(path.join(dir,'draft/cache/')));
  blocked();
  const state=hashFile(path.join(dir,'production-state.json'));
  run(['draft',dir]);
  const base=path.join(dir,'draft/current'), film=path.join(base,'animatic.mp4');
  const original=hashFile(film);
  const report=get(base,'report.json'), timeline=get(base,'timeline.json');
  const first=get(base,'audio/manifest.json');
  assert.deepEqual(report.chapters.map(c=>c.beat),['b01','b02']);
  assert.deepEqual(report.provisional,['b01','b02']);
  assert.equal(first.provider,'local');assert.equal(first.takes.length,2);
  assert.equal(first.takes[0].reused,true);
  assert.ok(timeline.duration>3);
  assert.deepEqual(timeline.scenes.map(s=>s.id),['b01','b02','b03']);
  assert.ok(timeline.scenes[1].duration+1e-8>=first.takes[1].duration+.4);
  const tracks=probe(film).streams;
  assert.deepEqual(tracks.map(s=>s.codec_type),['video','audio']);
  for (const stream of tracks) assert.ok(Math.abs(Number(stream.duration)-timeline.duration)<.035);
  assert.equal(report.sha256['animatic.mp4'],original);
  assert.equal(hashFile(path.join(dir,'production-state.json')),state);
  episode(dir,'ready','script');
  const old=revision(dir,'script');
  const hits=JSON.parse(episode(dir,'locate','00:00','00:03'));
  assert.equal(hits.revision,old);assert.equal(hits.scenes[0].id,'b01');
  deny(dir,'locate','00:60');
  const respond=(rev,ok)=>cli('tools/episode/episode.mjs',['decide',dir,'script','approve','Тест','Ответ для теста','--expect',rev],{ok});
  deny(dir,'decide','script','approve','Тест','Нет версии');
  for(const name of ['animatic.mp4','timeline.json','subtitles.ru.vtt',first.takes[0].path,'audio/manifest.json']) {
    const file=path.join(base,name);
    const length=fs.statSync(file).size;
    fs.appendFileSync(file,'!');
    assert.notEqual(revision(dir,'script'),old);
    deny(dir,'ready','script');respond(old,false);
    fs.truncateSync(file,length);
  }
  assert.equal(revision(dir,'script'),old);
  put(base,'report.json',{...report,chapters:[]});deny(dir,'ready','script');put(base,'report.json',report);
  const bytes=fs.readFileSync(still);
  fs.appendFileSync(still,'changed');deny(dir,'ready','script');fs.writeFileSync(still,bytes);
  b.narration='Теперь проверим размер.';
  put(dir,'beats.json',doc);episode(dir,'views');
  assert.match(run(['draft',dir],false),/technical/);
  review(dir,'technical');
  assert.match(deny(dir,'ready','script'),/устарел/);
  run(['draft',dir]);
  const second=get(base,'audio/manifest.json');
  assert.deepEqual(second.takes.map(t=>t.reused),[true,false]);
  assert.equal(first.takes[0].sha256,second.takes[0].sha256);
  assert.deepEqual(get(base,'report.json').changes.speech,['b02']);
  assert.equal(get(base,'report.json').changes.reused_fraction,2/3);
  assert.notEqual(hashFile(film),original);
  assert.equal(hashFile(path.join(dir,'production-state.json')),state);
  respond(old,false);
  episode(dir,'ready','script');
  const next=revision(dir,'script');
  respond(next,true);
  episode(dir,'require','script');
  respond(next,false);
  blocked();
  const accepted=hashFile(film);
  run(['draft',dir]);
  assert.equal(hashFile(film),accepted);
  const out=process.env.ACADEMY_TEST_DRAFT_OUT;
  if (out) {
    fs.mkdirSync(out,{recursive:true});
    fs.copyFileSync(film,path.join(out,'animatic.mp4'));
    fs.copyFileSync(path.join(base,'report.json'),path.join(out,'report.json'));
    execFileSync('ffmpeg',['-v','error','-i',film,'-vf','fps=2,scale=480:-2,tile=3x5','-frames:v','1','-y',path.join(out,'check.jpg')]);
  }
  console.log({voice:first.voice,first:report.duration,second:get(base,'report.json').duration,reused:second.reused});
});
