import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const [action, input, output, ...extra] = process.argv.slice(2);
const help = 'Usage: npm run media -- probe INPUT | normalize INPUT OUTPUT.wav | screen INPUT OUTPUT.mp4';
if (!input || extra.length || !['probe', 'normalize', 'screen'].includes(action) || (action === 'probe' ? !!output : !output)) {
  console.error(help);
  process.exit(2);
}
const source = resolve(input);
if (action === 'probe') {
  execFileSync('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', source], { stdio: 'inherit' });
} else if (action === 'screen') {
  execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-n', '-i', source, '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2,fps=30', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-ar', '48000', '-movflags', '+faststart', '-map_metadata', '-1', resolve(output)], { stdio: 'inherit' });
} else {
  // Use two-pass EBU R128 normalization and inspect the written result at the requested sample rate.
  const target = 'loudnorm=I=-16:LRA=11:TP=-1.5';
  const { spawnSync } = await import('node:child_process');
  const measured = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-nostats', '-i', source, '-map', '0:a:0',
    '-af', `${target}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' });
  if (measured.status !== 0) throw new Error(measured.error?.message || measured.stderr);
  const data = JSON.parse(measured.stderr.slice(measured.stderr.lastIndexOf('{'), measured.stderr.lastIndexOf('}') + 1));
  const params = { measured_I: data.input_i, measured_LRA: data.input_lra, measured_TP: data.input_tp,
    measured_thresh: data.input_thresh, offset: data.target_offset };
  if (Object.values(params).some(n => !Number.isFinite(Number(n)))) throw new Error('Insufficient signal for loudness measurement');
  const second = Object.entries(params).map(([k, v]) => `${k}=${v}`).join(':');
  execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-n', '-i', source, '-map', '0:a:0', '-af', `${target}:${second}:linear=true`,
    '-ar', '48000', '-c:a', 'pcm_s24le', '-map_metadata', '-1', resolve(output)], { stdio: 'inherit' });
}
