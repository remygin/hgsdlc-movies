import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { blank,cli,decision,deny,episode,fillBrief,fillScript,fillVisual,get,put,review,root,write } from '../helpers/episode.mjs';
import { hashFile } from '../../tools/episode/files.mjs';
import {answerAudit,prepareSpeech,sampleRoute} from '../helpers/tutorial.mjs';

const live=process.env.ACADEMY_TEST_LIVE === '1';

test('disposable episode from brief through byte-identical release and subsequent invalidation',t=>{
  const dir=blank(t);
  fillBrief(dir); fillScript(dir); fillVisual(dir);
  const doc=get(dir,'beats.json');
  const beat=doc.beats[0];
  beat.narration='Проверяем монтаж.'; delete beat.silent_purpose;
  if (!live) {
    put(dir,'tutorial/replay.json',sampleRoute(dir,doc));
    fs.appendFileSync(path.join(dir,'visual-direction.md'),'\n[title · b01](style-studies/a.html)\nСубтитры — да\n');
  }
  function observations(stage,gate) {
    if (live) return;
    const name='tutorial/'+stage+'-review.json';
    episode(dir,'check',stage,'--prepare');
    assert.match(deny(dir,'ready',gate),/Запишите наблюдения/);
    const receipt=get(dir,name);
    for (const id of Object.keys(receipt.notes)) receipt.notes[id]='Тестовое наблюдение одноразовой фикстуры '+id;
    put(dir,name,receipt);
    episode(dir,'check',stage,'--prepare');
    assert.deepEqual(get(dir,name),receipt);
    assert.match(deny(dir,'review',stage),/I02/);
    const audit=answerAudit(dir,stage);
    episode(dir,'audit',stage);
    episode(dir,'review',stage);
    const key=get(dir,'review-media/current.json');
    assert.equal(key.sha256,audit.sha256);
    assert.equal(key.stage,stage);
    assert.ok(fs.existsSync(path.join(dir,'review.html')));
    assert.match(deny(dir,'attempts','shown',stage,key.revision,'f'.repeat(64)),/I03/);
    episode(dir,'attempts','shown',stage,key.revision,key.sha256);
    assert.equal(get(dir,'review-media/'+stage+'-shown.json').revision,key.revision);
  }
  if (live) {
    // Replace the offline fixture pin with an actual, explicitly obtained product revision.
    fs.copyFileSync(path.join(root,'templates/episode/platform-lock.json'),path.join(dir,'platform-lock.json'));
    execFileSync('python3',[path.join(root,'tools/platform/platform.py'),'lock',dir]);
    const lock=get(dir,'platform-lock.json');
    fs.copyFileSync(path.join(root,'recording/fixtures/platform.json'),path.join(dir,'recording-plan.json'));
    beat.draft={detail:'Учебный пример команды'};beat.academy.material='screen-recording';beat.academy.actions=get(dir,'recording-plan.json').steps.map(s=>s.id);
    beat.academy.claims=['c01'];beat.academy.artifacts=['screen-take'];
    put(dir,'sources.json',{claims:[{id:'c01',kind:'demo',statement:'В учебной фикстуре доступна отдельная команда.',
      evidence:[{source:'Учебный стенд Academy',locator:'API команд и учебная карточка в /#/users',revision:lock.commit}]}]});
    put(dir,'assets.json',{schema_version:2,assets:[{id:'screen-take',beat_id:'b01',path:'recordings/planned/capture.webm',role:'screen-recording',status:'planned'}]});
  }
  put(dir,'beats.json',doc);episode(dir,'views');review(dir,'technical');
  if (!live) prepareSpeech(dir);
  decision(dir,'brief');
  deny(dir,'ready','script');
  cli('tools/episode/render.mjs',['draft',dir]);
  observations('draft','script');
  if (!live) {
    const visual=fs.readFileSync(path.join(dir,'visual-direction.md'),'utf8');
    write(dir,'visual-direction.md',visual.replace('title · b01','ui · b01'));
    assert.match(deny(dir,'ready','visual'),/P04.*title/);
    write(dir,'visual-direction.md',visual);
  }
  for(const gate of ['script','visual']) {episode(dir,'ready',gate);decision(dir,gate);episode(dir,'require',gate);}
  if (!live) {
    cli('tools/episode/render.mjs',['draft',dir]);
    const summary=JSON.parse(episode(dir,'attempts'));
    assert.equal(summary.draft_renders,1);
    assert.equal(summary.cache_hits,1);
  }
  let take;
  if (live) {
    const text=cli('recording/playwright/record.mjs',[dir]);
    take=fs.readdirSync(path.join(dir,'recordings')).filter(s=>s.startsWith('take-'))[0];
    assert.ok(take,text);
    const meta=get(dir,'recordings/'+take+'/capture.json');assert.equal(meta.ok,true);
    const manifest=get(dir,'assets.json');
    Object.assign(manifest.assets[0],{path:'recordings/'+take+'/capture.webm',source:'Учебный экземпляр HGSDLC',license_note:'Одноразовая локальная тестовая запись',status:'ready'});
    put(dir,'assets.json',manifest);
    cli('voiceover/voice.mjs',[dir,beat.id,'local']);
  } else {
    const wav=path.join(dir,'test-source.wav');
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','aevalsrc=0.15*sin(2*PI*(170*t+290*t*t)):s=48000:d=1.5','-c:a','pcm_s16le',wav]);
    cli('voiceover/voice.mjs',[dir,beat.id,'file',wav]);
  }
  episode(dir,'views');episode(dir,'validate');
  const voice=get(dir,'audio/manifest.json').takes[0];
  const comp=path.join(dir,'composition');
  fs.mkdirSync(path.join(comp,'media'),{recursive:true});
  fs.copyFileSync(path.join(root,'node_modules/gsap/dist/gsap.min.js'),path.join(comp,'media/gsap.min.js'));
  fs.copyFileSync(path.join(dir,voice.path),path.join(comp,'media/voice.wav'));
  let video='';
  if (live) {
    fs.copyFileSync(path.join(dir,'recordings',take,'capture.webm'),path.join(comp,'media/screen.webm'));
    video='<video muted id="screen-take" src="media/screen.webm" data-start="0.5" data-duration="2.5" data-media-start="0.5" data-track-index="1" style="position:absolute;top:104px;left:184px;width:912px;height:513px;object-fit:contain"></video>';
  }
  write(comp,'index.html',`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Контрольный кадр</title>
<link rel="icon" href="data:,"><script src="media/gsap.min.js"></script>
<style>*{box-sizing:border-box}body{margin:0;color:#171923;background:#f8fafc;font-family:sans-serif}main{position:relative;overflow:hidden}#b01{position:absolute;top:18px;left:64px;margin:0;font-size:52px}#subtitle-b01{position:absolute;bottom:40px;left:64px;background:#101820;color:#fff;padding:6px 12px;font-size:30px}</style>
</head><body><main data-composition-id="episode" data-start="0" data-duration="4" data-width="1280" data-height="720" data-fps="30">
<h1 class="clip" id="b01" data-start="0" data-duration="4" data-track-kind="graphics" data-track-index="0">Проверка монтажа</h1>
${video}
<div class="clip" id="subtitle-b01" data-start="0" data-duration="${voice.duration}" data-track-kind="captions" data-track-index="2"><span>${beat.narration}</span></div>
<audio id="voice-b01" src="media/voice.wav" data-start="0" data-duration="${voice.duration}" data-track-index="3"></audio>
</main><script>window.__timelines={episode:gsap.timeline({paused:true})};</script></body></html>`);
  try { cli('tools/episode/render.mjs',['preview',dir]); }
  catch (error) {
    const report=path.join(dir,'.last-cut-error.json');
    if (fs.existsSync(report)) console.error(fs.readFileSync(report,'utf8').slice(-26000));
    throw error;
  }
  const qa=get(dir,'previews/qa.json');
  assert.ok(!qa.checks.some(c=>c.status==='error'));
  assert.equal(qa.checks.find(c=>c.id==='human_review').status,'manual');
  assert.equal(qa.checks.find(c=>c.id==='audio_sync').status,'pass');
  assert.ok(fs.statSync(path.join(dir,'previews/contact.jpg')).size);
  const timeline=get(dir,'previews/timeline.json');
  assert.equal(timeline.scenes[0].voice.sha256,voice.audioSha256);
  if(live) assert.equal(timeline.scenes[0].recordings.length,1);
  write(dir,'qa-report.md','# Протокол технической фикстуры\n\nТест измерил потоки, таймлайн, SHA голоса и контактного листа; ответ рецензента ниже моделирует переход состояния.\n');
  review(dir,'video');
  observations('preview','preview');
  const validReview=get(dir,'video-review.json');const blocker=structuredClone(validReview);
  blocker.findings=[{id:'f01',severity:'blocker',status:'open',note:'Тест блокирующей ошибки'}];put(dir,'video-review.json',blocker);
  deny(dir,'ready','preview');cli('tools/episode/render.mjs',['final',dir],{ok:false});
  put(dir,'video-review.json',validReview);decision(dir,'preview');
  const preview=path.join(dir,'previews/preview.mp4');
  const before=hashFile(preview);
  cli('tools/episode/render.mjs',['final',dir]);
  const release=get(dir,'final/release.json');
  assert.equal(hashFile(path.join(dir,'final/final.mp4')),before);assert.equal(release.sha256,before);
  assert.equal(release.approval.id,get(dir,'production-state.json').decisions.at(-1).id);
  episode(dir,'require','preview');
  if (!live) {
    const summary=JSON.parse(episode(dir,'attempts'));
    assert.equal(summary.showings,2);
    assert.equal(summary.renders,2);
    assert.equal(summary.final_copies,1);
    assert.equal(summary.voice_attempts,1);
    episode(dir,'validate');
  }
  if (live) {
    const out=fs.mkdtempSync(path.join(root,'output','hardening-live-'));
    for (const name of ['qa.json','timeline.json','hf-check.json','contact.jpg']) fs.copyFileSync(path.join(dir,'previews',name),path.join(out,name));
    for (const name of ['release.json','final.mp4']) fs.copyFileSync(path.join(dir,'final',name),path.join(out,name));
    fs.copyFileSync(path.join(dir,'recordings',take,'capture.json'),path.join(out,'capture.json'));
    fs.copyFileSync(path.join(dir,'platform-lock.json'),path.join(out,'platform-lock.json'));
    console.log('Доказательства технического прогона',out);
  }
  fs.appendFileSync(preview,'changed');
  deny(dir,'require','preview');cli('tools/episode/render.mjs',['final',dir],{ok:false});
  assert.equal(hashFile(path.join(dir,'final/final.mp4')),before);
});
