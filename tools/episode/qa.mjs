import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { assert, hashFile, localFile, readJson, writeJson } from './files.mjs';
import { inputDigest, probe } from './timeline.mjs';
import {enabled} from './tutorial.mjs';
import {analyzeMovie} from './tutorial-media.mjs';

const required = ['hyperframes', 'decode', 'streams', 'dimensions', 'fps', 'duration', 'media', 'audio_sync', 'loudness', 'contact', 'human_review'];
const ffArgs = ['-hide_banner', '-nostdin', '-protocol_whitelist', 'file,pipe'];
function ffmpeg(...args) { return execFileSync('ffmpeg', [...ffArgs, '-v', 'error', ...args]); }
function frameRate(value) { const [n,d] = String(value).split('/').map(Number); return n / d; }
export function checkDiagnostics(d) {
  assert(d.ok && !d.browserSkipped && !d.cached && d.lint?.ok && d.lint.filesScanned > 0 && d.runtime?.ok && d.layout?.ok && d.layout.samples?.length > 0, 'Не завершены диагностика HyperFrames и браузерный layout');
  assert(d.contrast?.ok && d.contrast.enabled && d.contrast.samples?.length > 0 && Number.isInteger(d.contrast.checked), 'Аудит контраста отключён или не измерен');
  const warnings = ['lint','runtime','layout','contrast','motion','craft','audio'].reduce((sum, id) => sum + (d[id]?.warningCount || 0), 0);
  return { status: warnings || !d.contrast.checked ? 'warning' : 'pass',
    detail: `${d.layout.samples.length} точек layout, ${d.contrast.checked} измерений контраста, ${warnings} предупреждений`,
    layout_samples: d.layout.samples.length, contrast_measurements: d.contrast.checked,
    motion_samples: d.motion?.enabled ? d.motion.samples : null, craft_samples: d.craft?.enabled ? d.craft.samples : null,
    face_check: d.layout.faceCheck ?? { ran:false, reason:'нет результата в отчёте' } };
}
function streamInfo(video) {
  const info = probe(video);
  return { info, video: info.streams.filter(s => s.codec_type === 'video'), audio: info.streams.filter(s => s.codec_type === 'audio') };
}

// Compare the source and mix at the expected time. Downsampling and a short window bound memory for long episodes.
function pcm(file, offset, seconds) {
  return ffmpeg('-ss', String(Math.max(0, offset)), '-i', file, '-t', String(seconds), '-map', '0:a:0', '-f', 's16le', '-ar', '4000', '-ac', '1', 'pipe:1');
}
function voiceMatch(dir, video, take) {
  const duration = Math.min(8, take.duration);
  const offsets = new Set([0, (take.duration - duration) / 2, take.duration - duration]);
  let energy = 0, index = 0, windowStart = 0, reference, span = 0;
  for (const offset of offsets) {
    const samples = pcm(localFile(dir, take.path), offset, duration);
    const length = Math.min(1600, Math.floor(samples.length / 2));
    if (length <= 32) continue;
    for (let start = 0; start + length <= samples.length / 2; start += Math.floor(length / 2)) {
      let sum = 0;
      for (let i = 0; i < length; i += 4) sum += samples.readInt16LE(2 * (start + i)) ** 2;
      if (sum > energy) { energy = sum; index = start; reference = samples; span = length; windowStart = offset; }
    }
  }
  assert(span && 4 * energy / span > 9, 'Нет измеримого голоса в выборке ' + take.id);
  const expected = take.start + windowStart + index / 4000;
  const begin = Math.max(0, expected - 0.1);
  const mix = pcm(video, begin, span / 4000 + 0.2);
  const nominal = Math.round((expected - begin) * 4000);
  let best = -1, lag = 0;
  // Test near zero first so periodic sounds do not falsely prefer a distant, equivalent peak.
  for (let step = 0; step <= 400; step++) {
    for (const shift of step ? [step, -step] : [0]) {
      const pos = nominal + shift;
      if (pos < 0 || pos + span > mix.length / 2) continue;
      let dot = 0, power = 0;
      for (let i = 0; i < span; i += 4) {
        const sample = mix.readInt16LE((pos + i) * 2);
        dot += sample * reference.readInt16LE((index + i) * 2);
        power += sample ** 2;
      }
      const score = dot / Math.sqrt(power * energy || 1);
      if (score > best + 0.002) { best = score; lag = shift / 4000; }
    }
  }
  return { id: take.id, offset_seconds: lag, correlation: Number(best.toFixed(3)) };
}
export function contactSheet(file, target, timeline, coverage) {
  const frames = Math.max(1, Math.round(timeline.duration * timeline.fps));
  const count = Math.min(10, timeline.scenes.length);
  const samples = new Set([0, frames - 1]);
  for (let i = 0; i < count; i++) {
    const scene = timeline.scenes[count === 1 ? 0 : Math.round(i * (timeline.scenes.length - 1) / (count - 1))];
    samples.add(Math.min(frames - 1, Math.floor((scene.start + scene.end) * 0.5 * timeline.fps)));
  }
  const values = coverage ?? [...samples].sort((a,b) => a - b);
  const columns = Math.min(values.length, Math.max(3,Math.ceil(Math.sqrt(values.length/2))));
  const select = values.map(n => `eq(n,${n})`).join('+');
  const compare = coverage ? 'split=2[a][b];[b]hue=s=0[g];[a][g]vstack,' : '';
  ffmpeg('-i', file, '-vf', `select='${select}',scale=360:-2,${compare}tile=${columns}x${Math.ceil(values.length / columns)}`,
    '-frames:v', '1', '-y', target);
  assert(fs.statSync(target).size > 0, 'Контактный лист пуст');
  return values;
}
export function runQa(dir, out, timeline, sourceDigest) {
  const file = path.join(out, 'preview.mp4');
  const checks = [];
  const record = (id, operation) => {
    try { const result = operation(); checks.push({ id, status: 'pass', ...result }); }
    catch (error) { checks.push({ id, status: 'error', detail: error.message }); }
  };
  const { video, audio, info } = streamInfo(file);
  const v = video[0] || {};
  const tolerance = 1 / timeline.fps + 0.001;
  const hfReport = readJson(path.join(out, 'hf-check.json'));
  let loudness;
  const measureLoudness = () => {
    if (loudness) return loudness;
    const measure = spawnSync('ffmpeg', [...ffArgs, '-i', file, '-map', '0:a:0', '-af', 'loudnorm=I=-16:LRA=11:TP=-1.5:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
    assert(measure.status === 0, measure.stderr || 'Ошибка измерения loudnorm');
    const match = measure.stderr.match(/\{\s*"input_i"[^}]+\}/);
    assert(match, 'FFmpeg не вернул измерение loudnorm');
    loudness = JSON.parse(match[0]);
    return loudness;
  };
  const parameters = { quality: 'looks', width: v.width, height: v.height, fps: frameRate(v.avg_frame_rate),
    duration_seconds: Number(info.format.duration), video_codec: v.codec_name, pixel_format: v.pix_fmt,
    audio_codec: audio[0]?.codec_name ?? null, sample_rate: Number(audio[0]?.sample_rate) || null,
    channels: audio[0]?.channels ?? 0, hyperframes: hfReport._meta?.version };
  record('hyperframes', () => checkDiagnostics(hfReport));
  record('decode', () => { ffmpeg('-xerror', '-i', file, '-map', '0:v:0', '-map', '0:a?', '-f', 'null', '-'); return { detail: 'Полностью декодированы выбранные потоки FFmpeg' }; });
  record('streams', () => {
    assert(video.length === 1 && v.codec_name === 'h264', 'Ожидается один H.264 видеопоток');
    assert(audio.length <= 1 && (!audio.length || audio[0].codec_name === 'aac') && (!timeline.expected_audio || audio.length === 1), 'Отсутствует ожидаемый звук либо неожиданный тип потоков');
    if (!timeline.expected_audio && audio.length) assert(measureLoudness().input_tp === '-inf', 'В сцене появился незапланированный звук');
    return { detail: `H.264 × ${video.length}, AAC × ${audio.length}` };
  });
  record('dimensions', () => { assert(v.width === timeline.width && v.height === timeline.height, 'Размер отличается от композиции'); return { detail: `${v.width}×${v.height}` }; });
  record('fps', () => { assert(Math.abs(parameters.fps - timeline.fps) < 0.001 && Math.abs(frameRate(v.r_frame_rate) - timeline.fps) < 0.001, 'Частота кадров расходится с каноном'); return { detail: `${parameters.fps} fps` }; });
  record('duration', () => {
    assert(Math.abs(parameters.duration_seconds - timeline.duration) <= tolerance && Math.abs(Number(v.duration) - timeline.duration) <= tolerance && Math.abs(Number(v.nb_frames) - timeline.duration * timeline.fps) <= 1, 'Длительность или количество кадров расходятся с монтажом');
    if (audio.length) assert(Math.abs(Number(audio[0].duration) - timeline.duration) <= tolerance + 0.025, 'Длины звука и видео расходятся');
    return { detail: `${v.nb_frames} кадров, ${parameters.duration_seconds} с` };
  });
  record('media', () => {
    assert(inputDigest(dir) === sourceDigest, 'Входные материалы изменились во время рендера');
    const manualAssets = [];
    for (const scene of timeline.scenes) {
      for (const asset of scene.assets) {
        if (asset.display?.status === 'manual') manualAssets.push({
          beat_id: scene.beat_id, asset_id: asset.id, status: 'manual', detail: asset.display.detail
        });
      }
    }
    return { detail: 'Сверены исходники и привязки нативных клипов, перечисленные в timeline.json.',
      status: timeline.warnings?.length ? 'warning' : 'pass', warnings: timeline.warnings, manual_assets: manualAssets };
  });
  const voices = timeline.scenes.flatMap(scene => scene.voice ? [scene.voice] : []);
  record('audio_sync', () => {
    if (!voices.length) return { status: 'manual', detail: 'Реплик нет. Ритм действий и фон проверяются при просмотре.' };
    const measurements = voices.map(voice => voiceMatch(dir, file, voice));
    assert(measurements.every(m => m.correlation >= 0.3 && Math.abs(m.offset_seconds) <= tolerance), `Голос не совпадает с миксом в окне ±100 мс: ${JSON.stringify(measurements)}`);
    return { detail: 'Для каждого бита измерена корреляция фрагмента дорожки с итоговым миксом', measurements };
  });
  record('loudness', () => {
    if (!audio.length) return { status: 'manual', detail: 'Аудиопотока нет. Измерение громкости неприменимо.' };
    const value = measureLoudness();
    const integrated = Number(value.input_i), peak = Number(value.input_tp);
    assert(!voices.length || Number.isFinite(peak), 'Тишина на дорожке с диктором');
    const warn = !Number.isFinite(integrated) || Math.abs(integrated + 16) > 3 || peak > -1;
    return { status: warn ? 'warning' : 'pass', detail: `Измерено ${value.input_i} LUFS, ${value.input_tp} dBTP. Ориентир −16 ±3 LUFS и пик ≤ −1 dBTP.`, integrated_lufs: value.input_i, true_peak_dbtp: value.input_tp };
  });
  const tutorial = enabled(dir) ? analyzeMovie(dir,'preview',out,timeline) : undefined;
  record('contact', () => ({ detail: 'Декодированы кадры начала, окончания и середины выбранных сцен', frames: contactSheet(file, path.join(out, 'contact.jpg'), timeline, tutorial?.frames) }));
  checks.push({ id: 'human_review', status: 'manual', detail: 'Просмотреть полный файл со звуком, проверить смысл, переходы, произношение, субтитры, акценты и разборчивость UI.' });
  const contact = path.join(out, 'contact.jpg');
  const report = { version: 1, preview_sha256: hashFile(file), input_sha256: sourceDigest, timeline_sha256: hashFile(path.join(out, 'timeline.json')),
    contact_sha256: fs.existsSync(contact) ? hashFile(contact) : null, hf_sha256: hashFile(path.join(out, 'hf-check.json')), parameters, checks };
  if (tutorial) report.tutorial=tutorial;
  writeJson(path.join(out, 'qa.json'), report);
  return report;
}

export function verifyMachineQa(dir) {
  const file = name => localFile(dir, 'previews/' + name);
  const qa = readJson(file('qa.json'));
  assert(qa.version === 1 && qa.input_sha256 === inputDigest(dir), 'QA устарел относительно исходников');
  for (const [field, name] of [['preview_sha256','preview.mp4'], ['timeline_sha256','timeline.json'], ['contact_sha256','contact.jpg'], ['hf_sha256','hf-check.json']]) {
    assert(qa[field] === hashFile(file(name)), `QA устарел относительно ${name}`);
  }
  const diagnostics = checkDiagnostics(readJson(file('hf-check.json')));
  const t = readJson(file('timeline.json'));
  assert(t.version === 1 && t.beats_sha256 === hashFile(localFile(dir, 'beats.json')), 'Таймлайн устарел');
  const p = qa.parameters;
  assert(p?.fps === t.fps && p.width === t.width && p.height === t.height && p.quality === 'looks' && Math.abs(p.duration_seconds - t.duration) <= 1 / t.fps + 0.001, 'Параметры QA расходятся с таймлайном');
  assert(Array.isArray(qa.checks) && qa.checks.every(c => c.detail?.trim() && ['pass','warning','manual'].includes(c.status)), 'QA содержит ошибку или пустой результат');
  for (const id of required) {
    const matches = qa.checks.filter(c => c.id === id);
    assert(matches.length === 1, `Неполный или повторный QA ${id}`);
    const status = matches[0].status;
    if (id === 'human_review') assert(status === 'manual', 'Автомат не может утвердить просмотр');
    else if (id === 'audio_sync') assert(status === (t.scenes.some(s => s.voice) ? 'pass' : 'manual'), 'Не проверена синхронизация голоса');
    else if (id === 'loudness') assert(p.audio_codec ? ['pass','warning'].includes(status) : status === 'manual', 'Не проверена громкость');
    else if (id === 'hyperframes') assert(status === diagnostics.status, 'Статус HyperFrames расходится с измерением');
    else if (id === 'media') assert(['pass','warning'].includes(status), 'Не проверены медиа');
    else assert(status === 'pass', `Блокирующая проверка ${id} не выполнена`);
  }
  return qa;
}
