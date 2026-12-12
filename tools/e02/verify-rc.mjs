// Local package verification only. Public Git checks never read the episode or run FFprobe.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { assert, hashFile, localFile, readJson } from '../episode/files.mjs';

const required = ['E02-V8.5-RC.mp4', 'beats.json', 'narration.md', 'script.md', 'max.wav', 'max.vtt', 'max.srt'];
const reports = ['production-report.md', 'product-capture-quality-report.md', 'creative-review.md'];

function verifyFile(dir, name, sha) {
  assert(!/[:\x00-\x1f]/.test(name), 'Недопустимый путь к файлу');
  const file = localFile(dir, name);
  assert(fs.statSync(file, { throwIfNoEntry: false })?.isFile(), 'Нет файла ' + name);
  assert(typeof sha === 'string' && /^[a-f0-9]{64}$/.test(sha) && hashFile(file) === sha, 'Не совпадает SHA-256 для ' + name);
  return file;
}

function checkInventory(dir, files, prefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isDirectory()) checkInventory(path.join(dir, entry.name), files, name + '/');
    else {
      assert(entry.isFile(), 'Ожидался обычный файл ' + name);
      if (name === 'release-manifest.json' || entry.name === '.DS_Store') continue;
      assert(Object.hasOwn(files, name), 'В манифесте нет файла ' + name);
    }
  }
}

function timecode(ms) {
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  return pad(Math.floor(ms / 60000)) + ':' + pad(Math.floor(ms / 1000) % 60) + ',' + pad(ms % 1000, 3);
}

function verifyVideo(file, manifest) {
  const probe = spawnSync('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov',
    '-count_frames', '-show_streams', '-show_format', '-of', 'json', '-i', file], { encoding: 'utf8' });
  assert(probe.status === 0 && !probe.stderr.trim(), 'FFprobe не смог прочитать MP4 без ошибок');
  const { streams, format } = JSON.parse(probe.stdout);
  const video = streams.find(s => s.codec_type === 'video');
  const audio = streams.find(s => s.codec_type === 'audio');
  assert(streams.length === 2 && video && audio, 'Нужны один видеопоток и один аудиопоток');
  assert(video.codec_name === 'h264' && video.pix_fmt === 'yuv420p' && video.width === 1920 && video.height === 1080,
    'Ожидается H.264, yuv420p, 1920×1080');
  assert(video.avg_frame_rate === '30/1' && video.r_frame_rate === '30/1', 'Ожидается 30 кадров в секунду');
  assert(audio.codec_name === 'aac' && Number(audio.sample_rate) === 48000, 'Ожидается AAC, 48 кГц');
  const frames = Number(video.nb_read_frames);
  assert(frames > 0 && frames === Number(video.nb_frames) && frames === manifest.frames, 'Не совпадает число кадров');
  const seconds = frames / 30;
  assert(timecode(Math.round(seconds * 1000)) === manifest.duration && Math.abs(Number(video.duration) - seconds) < 0.001 &&
    [audio, format].every(s => Math.abs(Number(s.duration) - seconds) <= 1 / 30 + 0.001), 'Не совпадает длительность MP4');
}

function verifyReport(name, manifest) {
  const file = verifyFile(process.cwd(), 'reviews/E02/' + name, manifest.reports[name]);
  const text = fs.readFileSync(file, 'utf8');
  const hashes = [...text.matchAll(/^SHA-256 MP4 `([a-f0-9]{64})`$/gm)];
  assert(hashes.length === 1 && hashes[0][1] === manifest.sha256, 'Неверный SHA-256 MP4 в ' + name);
  assert(/\bV8\.5\b(?!\.\d)/.test(text), 'Отсутствует версия V8.5 в ' + name);
  assert(text.match(/\b\d{2}:\d{2},\d{3}\b/g)?.includes(manifest.duration), 'Отсутствует длительность MP4 в ' + name);
}

function verify(file) {
  assert(path.basename(file) === 'release-manifest.json' && fs.lstatSync(file).isFile(), 'Нужен файл release-manifest.json');
  const dir = path.dirname(path.resolve(file));
  const m = readJson(file);
  assert(m.episode === 'E02' && m.version === 'V8.5' && m.status === 'research-rc', 'Ожидается исследовательская редакция E02 V8.5');
  for (const map of [m.files, m.reports]) assert(map && typeof map === 'object' && !Array.isArray(map), 'Ожидаются списки files и reports с SHA-256');
  for (const name of required) assert(Object.hasOwn(m.files, name), 'В манифесте нет файла ' + name);
  assert(m.video === required[0] && m.sha256 === m.files[m.video], 'Не совпадает имя или SHA-256 MP4');
  assert(Object.keys(m.reports).length === reports.length && reports.every(name => Object.hasOwn(m.reports, name)),
    'Ожидаются три отчёта E02');
  for (const [name, sha] of Object.entries(m.files)) verifyFile(dir, name, sha);
  checkInventory(dir, m.files);
  for (const name of reports) verifyReport(name, m);
  verifyVideo(path.join(dir, m.video), m);
  console.log(`E02 V8.5 · исследовательский RC · ${m.duration} · ${m.frames} кадров · файлов ${Object.keys(m.files).length} · отчётов ${reports.length}\nSHA-256 MP4 ${m.sha256}`);
}

try {
  assert(process.argv.length === 3, 'Запуск из корня проекта — node tools/e02/verify-rc.mjs DIR/release-manifest.json');
  verify(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
