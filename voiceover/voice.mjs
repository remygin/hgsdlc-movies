import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquire as local } from './providers/local.mjs';
import { acquire as file } from './providers/file.mjs';

const root = fileURLToPath(new URL('..',import.meta.url));
const providers = {local, file, human:file};
async function run() {
  const [target,beatId,provider,input] = process.argv.slice(2);
  if (!target || !beatId || !Object.hasOwn(providers,provider)) throw Error('voice fixture|EPISODE BEAT local|file|human [аудиофайл]');
  const smoke = target === 'fixture';
  if (!smoke) execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),'require',target,'visual'],{stdio:'inherit'});
  const dir = smoke ? path.join(root,'output','voice-test') : path.resolve(target,'audio');
  const doc = smoke ? {beats:[{id:'b01',narration:'Проверяем запись голоса на этом компьютере.'}]} : JSON.parse(await fs.readFile(path.join(target,'beats.json'),'utf8'));
  const beat = doc.beats.find(b => b.id === beatId);
  if (!beat?.narration.trim() || !/^[a-zA-Z0-9_-]+$/.test(beatId)) throw Error('Бит с дикторской репликой не найден');
  await fs.mkdir(dir,{recursive:true});
  const lock = path.join(dir,'.voice-lock');
  await fs.mkdir(lock);
  const tempDir = await fs.mkdtemp(path.join(dir,'.voice-'));
  try {
    const source = await providers[provider]({text:beat.narration, input, tempDir});
    const wav = path.join(tempDir,'result.wav');
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-protocol_whitelist','file,pipe','-i',source,'-map','0:a:0','-vn','-ar','48000','-ac','1','-c:a','pcm_s16le',wav]);
    const seconds = Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',wav],{encoding:'utf8'}).trim());
    if (!Number.isFinite(seconds) || seconds <= 0) throw Error('Пустое аудио');
    const timingsFile = path.join(dir,'timing.json');
    let timings = {};
    try { timings = JSON.parse(await fs.readFile(timingsFile,'utf8')); } catch(e) { if(e.code !== 'ENOENT') throw e; }
    timings[beatId] = seconds;
    await fs.writeFile(path.join(tempDir,'timing.json'),JSON.stringify(timings,null,2)+'\n');
    const out = path.join(dir,beatId + '.wav');
    await fs.rename(wav,out);
    await fs.rename(path.join(tempDir,'timing.json'),timingsFile);
    console.log(out + ' (' + seconds + ' с)');
  } finally { await fs.rm(tempDir,{recursive:true,force:true}); await fs.rmdir(lock); }
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
