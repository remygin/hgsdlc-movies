import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquire as local } from './providers/local.mjs';
import { acquire as file } from './providers/file.mjs';
import { audioDuration, textHash } from './integrity.mjs';
import { hashFile, localFile, schemaCheck } from '../tools/episode/files.mjs';

const root = fileURLToPath(new URL('..',import.meta.url));
const providers = {local, file, human:file};

async function run() {
  const [target,beatId,provider,input] = process.argv.slice(2);
  if (!target || !beatId || !Object.hasOwn(providers,provider)) throw Error('voice fixture|EPISODE BEAT local|file|human [аудиофайл]');
  const smoke = target === 'fixture';
  const episode = smoke ? path.join(root,'output','voice-test') : await fs.realpath(target);
  const requireGate = () => {
    if (!smoke) execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),'require',episode,'visual'],{stdio:'inherit'});
  };
  requireGate();
  const doc = smoke ? {beats:[{id:'b01',narration:'Проверяем запись голоса на этом компьютере.'}]} : JSON.parse(await fs.readFile(localFile(episode,'beats.json'),'utf8'));
  const beat = doc.beats.find(b => b.id === beatId);
  if (!beat?.narration.trim() || !/^[a-zA-Z0-9_-]+$/.test(beatId)) throw Error('Бит с дикторской репликой не найден');
  const audio = localFile(episode,'audio');
  await fs.mkdir(audio,{recursive:true});
  // The manifest is the single mutable pointer. Complete, immutable WAVs precede its atomic replacement.
  const lock = path.join(episode,'.voice-lock');
  await fs.mkdir(lock);
  let tempDir;
  try {
    tempDir = await fs.mkdtemp(path.join(episode,'.voice-'));
    const manifestFile = localFile(episode,'audio/manifest.json');
    let manifest = {version:1,takes:[]};
    try { manifest = JSON.parse(await fs.readFile(manifestFile,'utf8')); } catch(e) { if(e.code !== 'ENOENT') throw e; }
    schemaCheck('voice-manifest',manifest);
    const source = await providers[provider]({text:beat.narration, input, tempDir});
    const importedHash = provider === 'local' ? null : hashFile(source);
    const wav = path.join(tempDir,'result.wav');
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file,pipe','-i',source,'-map','0:a:0','-vn','-ar','48000','-ac','1','-c:a','pcm_s16le',wav]);
    const audioSha256 = hashFile(wav);
    const duration = audioDuration(wav);
    const rel = 'audio/' + beatId + '.' + audioSha256 + '.wav';
    const voice = provider === 'local' ? (process.env.ACADEMY_LOCAL_VOICE || 'Milena') : (process.env.ACADEMY_VOICE_LABEL || 'Исходная дорожка');
    const parameters = {sampleRate:48000,channels:1,codec:'pcm_s16le'};
    if (importedHash) {
      if (hashFile(source) !== importedHash) throw Error('Исходная дорожка изменилась во время импорта');
      parameters.sourceSha256 = importedHash;
    }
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
    if (!smoke) execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),'views',episode],{stdio:'inherit'});
    console.log(path.join(episode,rel) + ' (' + duration + ' с)');
  } finally { if (tempDir) await fs.rm(tempDir,{recursive:true,force:true}); await fs.rmdir(lock); }
}
run().catch(e=>{console.error(e.message);process.exitCode = 1;});
