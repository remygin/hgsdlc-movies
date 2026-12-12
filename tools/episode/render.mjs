import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const root = fileURLToPath(new URL('../..',import.meta.url));
try {
  const [stage,episode] = process.argv.slice(2);
  if (!['preview','final'].includes(stage) || !episode) throw Error('cut preview|final episodes/EP-...');
  const dir = fs.realpathSync(episode);
  const gate = stage === 'preview' ? 'visual' : 'preview';
  const verify = () => execFileSync(process.execPath,[path.join(root,'tools/episode/episode.mjs'),'require',dir,gate],{stdio:'inherit'});
  verify();
  const fps = JSON.parse(fs.readFileSync(path.join(dir,'beats.json'),'utf8')).project.fps;
  const output = path.join(dir,stage === 'preview' ? 'previews' : 'final');
  fs.mkdirSync(output,{recursive:true});
  // Render outside the hashed preview tree. Publish only a complete file.
  const temp = path.join(dir,'.render-' + randomUUID() + '.mp4');
  const hf = (...args) => execFileSync(process.execPath,[path.join(root,'tools/media/hyperframes.mjs'),...args],{stdio:'inherit'});
  try {
    hf('lint',path.join(dir,'composition'));
    hf('render',path.join(dir,'composition'),'--fps',String(fps),'--quality','looks','-o',temp);
    execFileSync('ffmpeg',['-v','error','-xerror','-i',temp,'-map','0:v:0','-map','0:a?','-f','null','-'],{stdio:'inherit'});
    verify();
    const dest = path.join(output,stage + '.mp4');
    fs.renameSync(temp,dest);
    console.log(dest);
  } finally { fs.rmSync(temp,{force:true}); }
} catch(e) {console.error(e.message);process.exitCode=1;}
