import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const video = 'output/smoke.mp4';
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries',
  'stream=codec_name,codec_type,width,height,r_frame_rate,nb_frames,duration,sample_rate,channels,pix_fmt:format=duration,size',
  '-of', 'json', video], { encoding: 'utf8' }));
const picture = probe.streams.find(s => s.codec_type === 'video');
const audio = probe.streams.find(s => s.codec_type === 'audio');
assert.deepEqual([picture.codec_name, picture.width, picture.height, picture.r_frame_rate, picture.pix_fmt, Number(picture.nb_frames)],
  ['h264', 1280, 720, '30/1', 'yuv420p', 360]);
assert.equal(audio.codec_name, 'aac');
assert.equal(Number(audio.sample_rate), 48000);
assert.ok(Math.abs(Number(probe.format.duration) - 12) < 1 / 30);
assert.ok(Math.abs(Number(audio.duration) - Number(picture.duration)) < 1 / 30);
// Decode and locate each tone; a silent/misaligned AAC stream also has valid metadata.
const rate = 8000;
const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', video, '-map', '0:a:0', '-f', 's16le', '-ar', String(rate), '-ac', '1', 'pipe:1']);
const activeBins = new Set();
const block = rate / 100;
for (let offset = 0; offset + block * 2 <= pcm.length; offset += block * 2) {
  let energy = 0;
  for (let i = 0; i < block; i++) energy += (pcm.readInt16LE(offset + i * 2) / 32768) ** 2;
  if (Math.sqrt(energy / block) > 0.015) activeBins.add(offset / (block * 2));
}
const onsets = [...activeBins].filter(bin => !activeBins.has(bin - 1)).map(bin => bin / 100);
assert.equal(onsets.length, 3);
for (const [i, expected] of [3.8, 5.2, 6.6].entries()) assert.ok(Math.abs(onsets[i] - expected) < 1 / 30);
execFileSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', "select='eq(n,36)+eq(n,123)+eq(n,173)+eq(n,288)',scale=448:252,tile=2x2", '-frames:v', '1', '-y', 'output/smoke-contact.jpg']);
writeFileSync('output/smoke-probe.json', JSON.stringify({ ...probe, toneOnsetsSeconds: onsets }, null, 2) + '\n');
console.log(`360 frames, H.264 + AAC, ${probe.format.duration}s. Tone onsets: ${onsets.join(', ')}s. See output/smoke-contact.jpg.`);
