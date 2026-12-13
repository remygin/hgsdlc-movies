import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { blank,put,get,prepared,review,episode,decision,cli,legacyScript} from './helpers/episode.mjs';
import { audioDuration,inspectVoice,textHash } from '../voiceover/integrity.mjs';
import { hashFile } from '../tools/episode/files.mjs';

function example(t) {
  const dir=blank(t);
  const input=path.join(dir,'sample.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=300:sample_rate=48000:duration=1','-c:a','pcm_s16le',input]);
  const hash=hashFile(input), rel='audio/b01.'+hash+'.wav';
  fs.renameSync(input,path.join(dir,rel));
  const beats=[{id:'b01',duration:2,narration:'Проверяем.'}];
  const take={beatId:'b01',duration:audioDuration(path.join(dir,rel)),textSha256:textHash(beats[0].narration),
    path:rel,audioSha256:hash,provider:'file',voice:'Технический тест',
    parameters:{sampleRate:48000,channels:1,codec:'pcm_s16le',sourceSha256:hash}};
  put(dir,'audio/manifest.json',{version:1,takes:[take]});
  assert.deepEqual(inspectVoice(dir,beats).errors,[]);
  return {dir,beats,take};
}
for(const [label,edit] of [
  ['old narration',({beats})=>beats[0].narration+='!'],
  ['take exceeds scene',({beats})=>beats[0].duration=0.25],
  ['missing WAV',({dir,take})=>fs.unlinkSync(path.join(dir,take.path))],
  ['changed WAV',({dir,take})=>fs.appendFileSync(path.join(dir,take.path),'modified')],
  ['incorrect duration',({take})=>take.duration=8],
  ['invalid checksum',({take})=>take.audioSha256='0'.repeat(64)],
  ['unknown voice provider',({take})=>take.provider='missing'],
  ['escaping audio path',({take})=>take.path='../outside.wav']
]) test('voice integrity: '+label,t=>{
  const sample=example(t);edit(sample);put(sample.dir,'audio/manifest.json',{version:1,takes:[sample.take]});
  assert.ok(inspectVoice(sample.dir,sample.beats).errors.length);
});
test('legacy timing alone does not establish a current take',t=>{
  const {dir,beats}=example(t);fs.unlinkSync(path.join(dir,'audio/manifest.json'));
  put(dir,'audio/timing.json',{b01:1}); assert.match(inspectVoice(dir,beats).errors.join(),/Отсутствует актуальный дубль/);
});
test('repeated or detached voice beat is rejected',t=>{
  const {dir,beats,take}=example(t);const manifest=get(dir,'audio/manifest.json');manifest.takes.push(take);put(dir,'audio/manifest.json',manifest);
  assert.match(inspectVoice(dir,beats).errors.join(),/Повтор/);
  put(dir,'audio/manifest.json',{version:1,takes:[take]});assert.ok(inspectVoice(dir,[]).errors.length);
});

test('both import adapters retain original audio provenance and regenerate the measured storyboard',t=>{
  const dir=prepared(t);
  const doc=get(dir,'beats.json');
  doc.beats[0].narration='Тест.';
  put(dir,'beats.json',doc);episode(dir,'views');review(dir,'technical');
  decision(dir,'brief');legacyScript(dir);decision(dir,'visual');
  const input=path.join(dir,'sample.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=310:sample_rate=48000:duration=1',input]);
  for(const provider of ['file','human']) {
    cli('voiceover/voice.mjs',[dir,'b01',provider,input]);
    const {takes}=get(dir,'audio/manifest.json');assert.equal(takes.length,1);
    assert.equal(takes[0].provider,provider);
    assert.equal(takes[0].parameters.sourceSha256,hashFile(input));
    assert.deepEqual(inspectVoice(dir,doc.beats).errors,[]);
    episode(dir,'validate');episode(dir,'require','visual');
  }
});
