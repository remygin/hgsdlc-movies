import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { acquire as local } from './providers/local.mjs';
import { acquire as file } from './providers/file.mjs';
import { audioDuration, textHash } from './integrity.mjs';
import { cacheVoice, profiles } from './cache.mjs';
import {beginAttempt,finishAttempt} from '../tools/episode/attempts.mjs';
import { assert, hashFile, localFile, readJson, root, schemaCheck } from '../tools/episode/files.mjs';

const providers = {local, file, human:file};

async function prepareTake(mode,beat,input,tempDir,wav,master) {
  const parameters = {sampleRate:48000,channels:1,codec:'pcm_s16le'};
  if (Object.hasOwn(profiles,mode)) {
    const preset = profiles[mode];
    const draft = mode === 'draft';
    assert(draft ? !input : input, draft ? 'Черновой голос берёт текст из канона' : 'Укажите файл запроса озвучки');
    const request = draft ? {profile:mode,beatId:beat.id,canonicalText:beat.narration,synthesisText:beat.narration} : readJson(input);
    assert(!request.study && request.profile === mode && request.beatId === beat.id &&
      request.canonicalText === beat.narration, 'Для эпизода нужен запрос по актуальному канону и профилю');
    let asset = cacheVoice(request);
    if (!asset.hit && draft) {
      const source = await local({text:beat.narration,tempDir,voice:preset.voice_id});
      asset = cacheVoice(request,source);
    }
    assert(asset.wav, 'В кэше нет записи. Сначала импортируйте проверенный оригинал командой voice cache');
    // An edited block belongs to the episode. It must not replace the original or the decoded cache copy.
    const source = master ? await file({input:master}) : asset.wav;
    if (master) parameters.masterSha256 = hashFile(source);
    await fs.copyFile(source,wav);
    assert(hashFile(wav) === (parameters.masterSha256 ?? asset.audioSha256), 'WAV изменился во время импорта');
    Object.assign(parameters,{profile:mode,cacheKey:asset.key,sourceSha256:asset.originalSha256,language:asset.language,
      decodedSha256:asset.audioSha256,sourceProvider:asset.provider,voice_id:asset.voice_id,model_id:asset.model_id,synthesisSha256:asset.synthesisSha256,
      synthesisText:asset.synthesisText,synthesisParameters:asset.parameters,generation_id:asset.generation_id});
    return {provider:draft?'local':'file',voice:preset.voice,parameters};
  }
  const source = await providers[mode]({text:beat.narration,input,tempDir});
  const importedHash = mode === 'local' ? null : hashFile(source);
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file,pipe','-i',source,'-map','0:a:0','-vn','-ar','48000','-ac','1','-c:a','pcm_s16le',wav]);
  if (importedHash) {
    assert(hashFile(source) === importedHash,'Исходная дорожка изменилась во время импорта');
    parameters.sourceSha256 = importedHash;
  }
  const voice = mode === 'local' ? (process.env.ACADEMY_LOCAL_VOICE || profiles.draft.voice) : (process.env.ACADEMY_VOICE_LABEL || 'Исходная дорожка');
  return {provider:mode,voice,parameters};
}

async function run() {
  const [target,beatId,mode,input,master,...extra] = process.argv.slice(2);
  if (target === 'cache') {
    assert(beatId && !input && !master && !extra.length, 'voice cache REQUEST.json [ORIGINAL]');
    const request = readJson(beatId);
    assert(request.profile !== 'draft','Локальную озвучку создаёт команда voice EPISODE BEAT draft');
    console.log(JSON.stringify(cacheVoice(request,mode)));
    return;
  }
  if (!target || !beatId || extra.length || (master && mode !== 'production') ||
      !(Object.hasOwn(providers,mode) || Object.hasOwn(profiles,mode)))
    throw Error('voice fixture|EPISODE BEAT draft|production|local|file|human [REQUEST.json|аудиофайл] [MASTER.wav]');
  const smoke = target === 'fixture';
  const episode = smoke ? path.join(root,'output','voice-test') : await fs.realpath(target);
  if (!smoke && mode === 'draft') {
    assert(!input, 'Для черновика используется только локальная озвучка канона');
    const {sampleDraft} = await import('../tools/episode/draft.mjs');
    assert(/^[a-zA-Z0-9_-]+$/.test(beatId),'Некорректный ID реплики');
    const attempt=beginAttempt(episode,'voice',{beat:beatId});
    let sample;
    try { sample=sampleDraft(episode, beatId); }
    catch (error) { finishAttempt(attempt,{failed:true}); throw error; }
    finishAttempt(attempt,{file:sample.file,reused:sample.reused});
    console.log(JSON.stringify(sample));
    return;
  }
  const requireGate = () => {
    if (!smoke) execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),'require',episode,'visual'],{stdio:'inherit'});
  };
  requireGate();
  const doc = smoke ? {beats:[{id:'b01',duration:Infinity,narration:'Проверяем запись голоса на этом компьютере.'}]} : JSON.parse(await fs.readFile(localFile(episode,'beats.json'),'utf8'));
  const beat = doc.beats.find(b => b.id === beatId);
  if (!beat?.narration.trim() || !/^[a-zA-Z0-9_-]+$/.test(beatId)) throw Error('Бит с дикторской репликой не найден');
  const audio = localFile(episode,'audio');
  await fs.mkdir(audio,{recursive:true});
  // The manifest is the single mutable pointer. Complete, immutable WAVs precede its atomic replacement.
  const lock = path.join(episode,'.voice-lock');
  await fs.mkdir(lock);
  let tempDir,attempt,imported=false;
  try {
    if (!smoke) attempt=beginAttempt(episode,'voice',{beat:beatId});
    tempDir = await fs.mkdtemp(path.join(episode,'.voice-'));
    const manifestFile = localFile(episode,'audio/manifest.json');
    let manifest = {version:1,takes:[]};
    try { manifest = JSON.parse(await fs.readFile(manifestFile,'utf8')); } catch(e) { if(e.code !== 'ENOENT') throw e; }
    schemaCheck('voice-manifest',manifest);
    const wav = path.join(tempDir,'result.wav');
    const {provider,voice,parameters} = await prepareTake(mode,beat,input,tempDir,wav,master);
    const audioSha256 = hashFile(wav);
    const duration = audioDuration(wav);
    if (parameters.profile) assert(duration <= beat.duration + 0.0001, 'Речь выходит за границу бита ' + beat.id);
    const rel = 'audio/' + beatId + '.' + audioSha256 + '.wav';
    const take = {beatId,textSha256:textHash(beat.narration),provider,voice,parameters,path:rel,audioSha256,duration};
    manifest.takes = manifest.takes.filter(previous => previous.beatId !== beatId).concat(take);
    schemaCheck('voice-manifest',manifest);
    await fs.writeFile(path.join(tempDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
    requireGate();
    if (!smoke) {
      const latest = JSON.parse(await fs.readFile(localFile(episode,'beats.json'),'utf8')).beats.find(b => b.id === beatId);
      if (latest?.narration !== beat.narration) throw Error('Реплика изменилась во время озвучки');
    }
    await fs.rename(wav,localFile(episode,rel));
    await fs.rename(path.join(tempDir,'manifest.json'),manifestFile);
    imported=true;
    finishAttempt(attempt);
    if (!smoke) execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),'views',episode],{stdio:'inherit'});
    console.log(path.join(episode,rel) + ' (' + duration + ' с)');
  } catch (error) {
    if (!imported) finishAttempt(attempt,{failed:true});
    throw error;
  } finally { if (tempDir) await fs.rm(tempDir,{recursive:true,force:true}); await fs.rmdir(lock); }
}
run().catch(e=>{console.error(e.message);process.exitCode = 1;});
