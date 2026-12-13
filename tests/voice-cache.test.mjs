import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {cli,decision,get,put,temp,prepared,episode,review,legacyScript} from './helpers/episode.mjs';
import {profiles} from '../voiceover/cache.mjs';
import {audioDuration,inspectVoice,textHash} from '../voiceover/integrity.mjs';
import {hashFile} from '../tools/episode/files.mjs';

const request = {
  profile:'production',beatId:'b01',canonicalText:'Работает AI.',synthesisText:'Работает эй-ай.',
  study:true, model_id:'eleven_multilingual_v2',parameters:{speed:0.93,stability:0.5},
  generation_id:'synthetic-fixture',credits:0
};

function fixture(t) {
  const dir = temp(t);
  const env = {...process.env,ACADEMY_VOICE_CACHE:path.join(dir,'cache')};
  const original = path.join(dir,'original.mp3');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=300:sample_rate=44100:duration=1',original]);
  const input = path.join(dir,'request.json');
  const voice = (args,ok=true) => cli('voiceover/voice.mjs',args,{env,ok});
  const run = (data,source,ok=true) => {
    put(dir,'request.json',data);
    const result = voice(['cache',input,...(source ? [source] : [])],ok);
    return ok ? JSON.parse(result) : result;
  };
  return {dir,original,input,voice,run,cache:env.ACADEMY_VOICE_CACHE};
}

test('one local import preserves compressed source and reuses a byte-verified 48 kHz WAV',t=>{
  const {run,original,cache} = fixture(t);
  const miss = run(request);
  assert.deepEqual(miss,{hit:false,key:miss.key});
  assert.ok(!fs.existsSync(cache));
  const asset = run(request,original);
  assert.equal(asset.hit,false);
  assert.equal(asset.key,miss.key);
  assert.deepEqual(fs.readFileSync(asset.original),fs.readFileSync(original));
  assert.equal(asset.originalSha256,hashFile(original));
  assert.equal(asset.sourceFormat.codec_name,'mp3');
  assert.equal(asset.audioSha256,hashFile(asset.wav));
  assert.equal(asset.duration,audioDuration(asset.wav));
  assert.ok(Math.abs(asset.duration-1) < 0.001);
  assert.equal(asset.textSha256,textHash(request.canonicalText));
  assert.equal(asset.synthesisSha256,textHash(request.synthesisText));
  assert.equal(asset.voice_id,'2OdNfs9Z4GCMvoFiCavC');
  const prior = fs.statSync(asset.wav).mtimeMs;
  fs.unlinkSync(original);
  const repeat = run({...request,beatId:'b02',parameters:{stability:0.5,speed:0.93},generation_id:null,credits:null});
  assert.equal(repeat.hit,true);
  assert.equal(repeat.key,miss.key);
  assert.equal(repeat.beatId,'b02');
  assert.equal(repeat.generation_id,request.generation_id);
  assert.equal(repeat.credits,0);
  assert.equal(fs.statSync(asset.wav).mtimeMs,prior);
  for (const change of [{canonicalText:'Другая реплика.'},{synthesisText:'Новая фонетика.'},
    {model_id:'eleven_v3'},{parameters:{...request.parameters,speed:0.95}}]) {
    const other = run({...request,...change});
    assert.ok(!other.hit && other.key !== miss.key);
  }
});

test('a different original or receipt never replaces a cached take',t=>{
  const {run,original} = fixture(t);
  const asset = run(request,original);
  fs.appendFileSync(original,'x');
  assert.match(run(request,original,false),/другой дубль/);
  assert.match(run({...request,generation_id:'different'},null,false),/другой дубль/);
  assert.match(run({...request,credits:1},null,false),/другой дубль/);
  assert.equal(run(request).originalSha256,asset.originalSha256);
});

for (const part of ['metadata','original','wav']) test('voice cache rejects damaged '+part+' without reimport',t=>{
  const {run,original} = fixture(t);
  const asset = run(request,original);
  fs.appendFileSync(asset[part],'X');
  assert.match(run(request,original,false),/Поврежд/);
});

test('unsafe requests and invalid input cannot populate the cache',t=>{
  const {run,cache,original} = fixture(t);
  for (const change of [{voice_id:'other'},{study:false,model_id:'unexpected'},{study:false,parameters:{unexpected:1}},
    {canonicalText:''},{synthesisText:' '},{model_id:null},{parameters:{api_key:'dummy'}},{unknown:true},
    {profile:'draft'},{originalSha256:'0'.repeat(64)}]) run({...request,...change},original,false);
  fs.writeFileSync(original,'invalid');
  run(request,original,false);
  assert.deepEqual(fs.readdirSync(cache),[]);
});

test('production uses the profile and exact approved beat, retains Gate 3 and verifies local media',t=>{
  const {run,original,voice,input} = fixture(t);
  const dir = prepared(t);
  const doc = get(dir,'beats.json');
  doc.beats[0].narration = request.canonicalText;
  put(dir,'beats.json',doc);
  episode(dir,'views');
  review(dir,'technical');
  const preset = profiles.production;
  const data = {...request,study:false,model_id:preset.model_id,parameters:preset.parameters};
  const args = [dir,'b01','production',input];
  const sample = run({...data,study:true},original);
  voice(args,false);
  assert.deepEqual(get(dir,'audio/manifest.json').takes,[]);
  decision(dir,'brief');legacyScript(dir);decision(dir,'visual');
  assert.match(voice(args,false),/актуальному канону/);
  for (const change of [{beatId:'b02'},{canonicalText:data.canonicalText+' '},{synthesisText:'Другая реплика.'},
    {voice_id:'other'},{model_id:'unexpected'},{parameters:{unexpected:true}}]) {
    put(path.dirname(input),'request.json',{...data,...change});
    voice(args,false);
  }
  assert.equal(run(data).hit,true);
  voice(args);
  const {takes} = get(dir,'audio/manifest.json');
  assert.equal(takes.length,1);
  const take = takes[0];
  assert.equal(take.audioSha256,sample.audioSha256);
  assert.equal(take.voice,preset.voice);
  assert.equal(take.provider,'file');
  assert.equal(take.parameters.sourceProvider,preset.provider);
  assert.equal(take.parameters.sourceSha256,sample.originalSha256);
  assert.equal(take.parameters.cacheKey,sample.key);
  assert.equal(take.parameters.model_id,preset.model_id);
  assert.deepEqual(inspectVoice(dir,doc.beats).errors,[]);
  episode(dir,'validate');
  episode(dir,'require','visual');
  const master = path.join(dir,'master.wav');
  execFileSync('ffmpeg',['-v','error','-i',sample.wav,'-af','adelay=300',master]);
  voice([...args,original],false);
  assert.equal(get(dir,'audio/manifest.json').takes[0].audioSha256,sample.audioSha256);
  voice([...args,master]);
  const edited = get(dir,'audio/manifest.json').takes[0];
  assert.equal(edited.parameters.sourceSha256,sample.originalSha256);
  assert.equal(edited.parameters.decodedSha256,sample.audioSha256);
  assert.equal(edited.audioSha256,hashFile(master));
  assert.equal(edited.parameters.masterSha256,edited.audioSha256);
  assert.ok(Math.abs(edited.duration - sample.duration - 0.3) < 0.0001);
  assert.deepEqual(inspectVoice(dir,doc.beats).errors,[]);
  assert.equal(run(data).audioSha256,sample.audioSha256);
  episode(dir,'validate');
  episode(dir,'require','visual');
  for (const change of [{profile:'unknown'}, {profile:'draft'}, {model_id:'unexpected'}]) {
    const changed = {...take,parameters:{...take.parameters,...change}};
    put(dir,'audio/manifest.json',{version:1,takes:[changed]});
    assert.match(inspectVoice(dir,doc.beats).errors.join(),/параметры синтеза/);
  }
});
