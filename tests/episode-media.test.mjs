import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, copyFileSync, rmSync, renameSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { hashFile, readJson, root, writeJson } from '../tools/episode/files.mjs';
import { textHash } from '../voiceover/integrity.mjs';
import { deriveTimeline, inputDigest } from '../tools/episode/timeline.mjs';
import { runQa, verifyMachineQa } from '../tools/episode/qa.mjs';

// Unit-level diagnostics below are deliberately synthetic. The lifecycle integration exercises actual HF check + render.
let dir, out, narration, source;
const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner','-v','error','-y', ...args]);
function encode(delay = 0, size = '320x180') {
  ff('-f','lavfi','-i','color=blue:s=' + size + ':r=30:d=2', '-i',source,'-af',`adelay=${delay}:all=1,apad`, '-t','2',
    '-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',path.join(out,'preview.mp4'));
}
function qa(timeline) {
  writeJson(path.join(out,'timeline.json'),timeline);
  return runQa(dir,out,timeline,inputDigest(dir));
}
function html(second = 0, audioPath = 'assets/voice.wav') {
  return `<!doctype html><html><body><main data-composition-id="root" data-width="320" data-height="180" data-start="0" data-duration="2"><div id="b01" class="clip" data-start="${second}" data-duration="2" data-track-kind="graphics" data-track-index="0">Сцена</div><audio id="voice-b01" data-start="0" data-duration="1" data-track-index="1" src="${audioPath}"></audio><div id="subtitle-b01" data-track-kind="captions" data-start="0" data-duration="1" data-track-index="2">Субтитр</div></main></body></html>`;
}
before(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'academy-episode-media-test-'));
  cpSync(path.join(root,'templates/episode'),dir,{recursive:true});
  out = path.join(dir,'previews'); mkdirSync(out,{recursive:true}); mkdirSync(path.join(dir,'composition/assets'),{recursive:true});
  narration = 'Проверяем звуковую дорожку';
  const doc = readJson(path.join(dir, 'beats.json'));
  doc.project.target_duration = 2; doc.beats[0].duration = 2; doc.beats[0].narration = narration;
  writeJson(path.join(dir,'beats.json'),doc);
  const input = path.join(dir,'composition/assets/voice.wav');
  ff('-f','lavfi','-i','anoisesrc=color=pink:amplitude=0.16:duration=1:seed=91:sample_rate=48000', '-af','afade=t=in:d=0.05,afade=t=out:st=0.8:d=0.2','-ac','1','-c:a','pcm_s16le', input);
  const hash = hashFile(input), rel = `audio/b01.${hash}.wav`;
  source = path.join(dir,rel); copyFileSync(input,source);
  writeJson(path.join(dir,'audio/manifest.json'), {version:1,takes:[{beatId:'b01', textSha256:textHash(narration),provider:'file',voice:'fixture',parameters:{sampleRate:48000,channels:1,codec:'pcm_s16le'},path:rel,audioSha256:hash,duration:1}]});
  writeFileSync(path.join(dir,'composition/index.html'),html());
  writeJson(path.join(out,'hf-check.json'), {ok:true,browserSkipped:false,lint:{ok:true,filesScanned:1},runtime:{ok:true},layout:{ok:true,samples:[0.5]},contrast:{ok:true,enabled:true,samples:[0.5],checked:1},_meta:{version:'test-double'}});
});
after(() => { if (dir) rmSync(dir,{recursive:true,force:true}); });

test('Native timeline binds beat, voice and subtitle to actual clip times', () => {
  const t = deriveTimeline(dir);
  assert.deepEqual([t.width,t.height,t.fps,t.duration],[320,180,30,2]);
  assert.deepEqual(t.scenes[0].subtitles,[{id:'subtitle-b01',start:0,end:1}]);
  assert.equal(t.scenes[0].voice.sha256,hashFile(source));
  assert.equal(t.scenes[0].voice.text_sha256,textHash(narration));
});
test('Moved beat, alien voice bytes and traversal reference fail before render', () => {
  const entry = path.join(dir,'composition/index.html');
  try {
    writeFileSync(entry,html(0.5)); assert.throws(() => deriveTimeline(dir),/Нужен клип/);
    writeFileSync(path.join(dir,'composition/assets/alien.wav'),'alien');
    writeFileSync(entry,html(0,'assets/alien.wav')); assert.throws(() => deriveTimeline(dir),/другая запись/i);
    writeFileSync(entry,html(0,'../voice.wav')); assert.throws(() => deriveTimeline(dir),/ресурс|вне эпизода/);
    writeFileSync(entry,html(0,'https://example.invalid/voice.wav')); assert.throws(() => deriveTimeline(dir),/локальный ресурс/);
  } finally { writeFileSync(entry,html()); }
});
test('QA decodes, measures, cross-correlates and links contact sheet to preview', () => {
  encode(); const report = qa(deriveTimeline(dir));
  assert.deepEqual(report.checks.filter(c=>c.status==='error'),[]);
  assert.equal(report.checks.find(c=>c.id==='human_review').status,'manual');
  assert.equal(verifyMachineQa(dir).preview_sha256,hashFile(path.join(out,'preview.mp4')));
});
test('QA detects real offset and wrong render dimensions', () => {
  encode(85,'640x360'); const report = qa(deriveTimeline(dir));
  assert.deepEqual(report.checks.filter(c=>c.status==='error').map(c=>c.id),['dimensions','audio_sync']);
  assert.throws(()=>verifyMachineQa(dir));
});
test('QA rejects replaced inputs, preview, report omissions and missing HF runtime', () => {
  encode(); const timeline=deriveTimeline(dir); const report=qa(timeline); const file=path.join(out,'qa.json');
  writeJson(file,{...report,checks:report.checks.filter(c=>c.id!=='decode')}); assert.throws(()=>verifyMachineQa(dir),/QA decode/);
  writeJson(file,report); const fileToMove=path.join(out,'preview.mp4'); renameSync(fileToMove,fileToMove+'.bak');
  try { writeFileSync(fileToMove,'changed'); assert.throws(()=>verifyMachineQa(dir),/preview.mp4/); }
  finally { renameSync(fileToMove+'.bak',fileToMove); }
  const beats=path.join(dir,'beats.json'), original=readFileSync(beats); writeFileSync(beats,Buffer.concat([original,Buffer.from('\n')]));
  try { assert.throws(()=>verifyMachineQa(dir),/исходников/); } finally {writeFileSync(beats,original);}
  const h=path.join(out,'hf-check.json'); const saved=readFileSync(h); writeJson(h,{ok:true,browserSkipped:true});
  try { assert.equal(qa(timeline).checks.find(c=>c.id==='hyperframes').status,'error'); }
  finally {writeFileSync(h,saved);}
});

test('Native screen trims retain source times and reject clips past end of the actual recording', () => {
  const entry=path.join(dir,'composition/index.html'), canon=path.join(dir,'beats.json'), manifest=path.join(dir,'assets.json');
  const oldDoc=readJson(canon), oldAssets=readJson(manifest), doc=structuredClone(oldDoc);
  mkdirSync(path.join(dir,'recordings'),{recursive:true});
  const capture=path.join(dir,'recordings/synthetic.mp4');
  ff('-f','lavfi','-i','color=blue:s=64x64:r=30:d=1.5','-c:v','libx264',capture);
  copyFileSync(capture,path.join(dir,'composition/assets/capture.mp4'));
  doc.beats[0].academy.material='screen-recording'; doc.beats[0].academy.artifacts=['take']; writeJson(canon,doc);
  writeJson(manifest,{schema_version:2,assets:[{id:'take',beat_id:'b01',role:'screen-recording',status:'ready',path:'recordings/synthetic.mp4',source:'test',license_note:'synthetic',capture:{kind:'external',evidence:'Синтетический контрольный источник'}}]});
  const withVideo = offset => html().replace('</main>',`<video id="take" muted src="assets/capture.mp4" data-start="0.25" data-duration="0.5" data-media-start="${offset}" data-track-index="4"></video></main>`);
  try {
    writeFileSync(entry,withVideo(0.7));
    const timeline=deriveTimeline(dir), clip=timeline.scenes[0].recordings[0];
    assert.deepEqual([clip.asset_id,clip.start,clip.end,clip.source_in,clip.source_out],['take',0.25,0.75,0.7,1.2]);
    assert.ok(timeline.warnings.some(w=>w.includes('Внешний материал')));
    writeFileSync(entry,withVideo(1.3)); assert.throws(()=>deriveTimeline(dir),/границы/);
  } finally { writeJson(canon,oldDoc); writeJson(manifest,oldAssets); writeFileSync(entry,html()); }
});

test('Screenshot and footage bind the displayed bytes; a CSS image remains explicitly manual', () => {
  const entry=path.join(dir,'composition/index.html'), canon=path.join(dir,'beats.json'), manifest=path.join(dir,'assets.json');
  const oldDoc=readJson(canon), oldAssets=readJson(manifest), doc=structuredClone(oldDoc);
  mkdirSync(path.join(dir,'assets'),{recursive:true});
  const image=path.join(dir,'assets/source.png'); ff('-f','lavfi','-i','color=blue:s=64x64', '-frames:v','1',image);
  copyFileSync(image,path.join(dir,'composition/assets/view.png'));
  ff('-f','lavfi','-i','color=red:s=64x64','-frames:v','1',path.join(dir,'composition/assets/other.png'));
  const footage=path.join(dir,'assets/source.mp4');ff('-f','lavfi','-i','color=green:s=64x64:r=30:d=1','-c:v','libx264',footage);
  copyFileSync(footage,path.join(dir,'composition/assets/footage.mp4'));
  doc.beats[0].academy.material='screenshot';doc.beats[0].academy.artifacts=['still','film'];writeJson(canon,doc);
  writeJson(manifest,{schema_version:2,assets:[{id:'still',beat_id:'b01',role:'screenshot',status:'ready',path:'assets/source.png',capture:{kind:'external',evidence:'Синтетическое изображение'}},
    {id:'film',beat_id:'b01',role:'footage',status:'ready',path:'assets/source.mp4'}]});
  const insert = markup => html().replace('</main>',markup+'<video id="film" src="assets/footage.mp4" muted data-start="1" data-duration="0.5" data-media-start="0.25" data-track-index="4"></video></main>');
  const imageTag = src => `<img id="still" src="assets/${src}.png" data-start="0" data-duration="1" data-track-index="5">`;
  try {
    writeFileSync(entry,insert(imageTag('view')));
    let t=deriveTimeline(dir);
    assert.deepEqual(t.scenes[0].assets.map(a=>a.display.status),['verified','verified']);
    assert.equal(t.scenes[0].assets[1].display.clips[0].source_out,0.75);
    writeFileSync(entry,insert(imageTag('other')));assert.throws(()=>deriveTimeline(dir),/Другая запись/);
    writeFileSync(entry,insert('<div style="background-image:url(assets/view.png)"></div>'));
    t=deriveTimeline(dir);assert.equal(t.scenes[0].assets[0].display.status,'manual');
    encode();const result=qa(t).checks.find(c=>c.id==='media');assert.equal(result.status,'warning');
    assert.equal(result.manual_assets[0].asset_id,'still');
  } finally {writeJson(canon,oldDoc);writeJson(manifest,oldAssets);writeFileSync(entry,html());}
});
