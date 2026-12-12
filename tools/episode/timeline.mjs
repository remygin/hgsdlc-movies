import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { assert, hashFile, localFile, readJson, root } from './files.mjs';
import { verifyCaptures } from './captures.mjs';
import { inspectVoice } from '../../voiceover/integrity.mjs';

export function hf(...args) {
  return execFileSync(process.execPath, [path.join(root, 'tools/media/hyperframes.mjs'), ...args],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
}
export function probe(file) {
  return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }));
}
const cacheNames = new Set(['.DS_Store', '.hyperframes', '.thumbnails', '.waveform-cache']);
// Recomputed before and after the render, and before approval. Render caches and outputs are excluded.
export function inputDigest(dir) {
  const digest = createHash('sha256');
  const add = name => {
    const file = localFile(dir, name);
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat?.isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) if (!cacheNames.has(child)) add(`${name}/${child}`);
    } else {
      assert(!stat || stat.isFile(), `Ожидался файл ${name}`);
      digest.update(JSON.stringify([name, stat ? hashFile(file) : null]));
    }
  };
  for (const name of ['beats.json', 'assets.json', 'platform-lock.json', 'recording-plan.json', 'audio', 'composition']) add(name);
  for (const asset of readJson(localFile(dir, 'assets.json')).assets) {
    if (asset.status === 'ready') {
      add(asset.path);
      if (['screenshot','screen-recording'].includes(asset.role) && asset.capture?.kind !== 'external') {
        add(asset.capture?.receipt || path.posix.join(path.posix.dirname(asset.path), 'capture.json'));
      }
    }
  }
  return digest.digest('hex');
}

function clipRecord(row) {
  return { id: row.elementId, start: row.absStart, end: row.absEnd };
}
function mediaFile(dir, row) {
  assert(typeof row.src === 'string' && !/^[\w+.-]+:|[?#%]/.test(row.src), `У клипа ${row.id} нужен локальный src`);
  const rel = row.src.replace(/^\.\//, '');
  return localFile(path.join(dir, 'composition'), rel);
}
function matches(interval, start, end, tolerance) {
  return Number.isFinite(interval.absStart) && Number.isFinite(interval.absEnd) &&
    Math.abs(interval.absStart - start) <= tolerance && Math.abs(interval.absEnd - end) <= tolerance;
}

export function deriveTimeline(dir) {
  const doc = readJson(localFile(dir, 'beats.json'));
  const { takes, errors, warnings } = inspectVoice(dir, doc.beats);
  assert(!errors.length, errors.join('\n'));
  const assets = readJson(localFile(dir, 'assets.json')).assets;
  const composition = localFile(dir, 'composition');
  warnings.push(...verifyCaptures(dir, doc, assets));
  execFileSync('python3', [path.join(root, 'tools/episode/local_resources.py'), composition], { stdio: ['ignore','pipe','pipe'] });
  const { timeline } = JSON.parse(hf('timeline', composition, '--json'));
  const info = JSON.parse(hf('info', composition, '--json'));
  const rows = timeline.tracks.flatMap(track => track.rows);
  const frame = 1 / doc.project.fps;
  const [aspectWidth, aspectHeight] = doc.project.aspect.split(':').map(Number);
  assert(info.width * aspectHeight === info.height * aspectWidth, 'Размер композиции расходится с project.aspect');
  let end = 0;
  const scenes = doc.beats.map(beat => {
    const start = end;
    end = Number((start + beat.duration).toFixed(9));
    const hosts = rows.filter(r => r.elementId === beat.id && !r.nested && r.trackKind === 'graphics');
    assert(hosts.length === 1 && matches(hosts[0], start, end, frame / 2), `Нужен клип graphics #${beat.id} в ${start}–${end} с`);
    const within = row => row.absStart >= start - frame / 2 && row.absEnd <= end + frame / 2 && row.absEnd > row.absStart;
    let voice = null;
    const take = takes.find(t => t.beatId === beat.id);
    if (take && beat.narration.trim()) {
      const audio = rows.filter(r => r.elementId === `voice-${beat.id}` && r.kind === 'audio');
      assert(audio.length === 1, `Нужна дорожка #voice-${beat.id}`);
      const row = audio[0];
      assert(within(row) && Math.abs(row.duration - take.duration) <= frame && (row.mediaStart ?? 0) === 0 && (row.playbackRate ?? 1) === 1 && row.volume !== 0, `Длительность, скорость или положение голоса ${beat.id}`);
      assert(hashFile(mediaFile(dir, row)) === take.audioSha256, `В композиции другая запись голоса ${beat.id}`);
      voice = { ...clipRecord(row), path: take.path, sha256: take.audioSha256, duration: take.duration, text_sha256: take.textSha256 };
    }
    const references = (beat.academy.artifacts || []).map(id => {
      const asset = assets.find(a => a.id === id && a.beat_id === beat.id);
      assert(asset?.status === 'ready', `Материал ${id} не готов`);
      const src = localFile(dir, asset.path);
      return { id, path: asset.path, sha256: hashFile(src), role: asset.role };
    });
    const recordings = [];
    for (const asset of references) {
      const kind = { 'screen-recording': 'video', screenshot: 'img', footage: 'video' }[asset.role];
      if (!kind) continue;
      const named = rows.filter(r => r.elementId === asset.id || r.elementId?.startsWith(asset.id + '--'));
      let clips = named.filter(r => r.kind === kind && r.src);
      if (clips.length) {
        assert(clips.every(r => within(r) && hashFile(mediaFile(dir, r)) === asset.sha256), `Другая запись или границы клипа ${asset.id}`);
      } else {
        // Static HTML may use another clip id. Match actual local media bytes if a native timed element exists.
        clips = rows.filter(r => r.kind === kind && r.src && within(r) && hashFile(mediaFile(dir, r)) === asset.sha256);
      }
      if (!clips.length) {
        assert(asset.role !== 'screen-recording', `Нет фрагмента записи ${asset.id}`);
        asset.display = { status: 'manual', detail: 'Нативная дорожка с этими байтами не установлена. Сверьте изображение с источником при просмотре.', clips: [] };
        warnings.push(`${beat.id}/${asset.id}: ${asset.display.detail}`);
        continue;
      }
      if (kind === 'img') {
        asset.display = { status: 'verified', clips: clips.map(clipRecord) };
        continue;
      }
      const media = probe(localFile(dir, asset.path));
      assert(media.streams.some(s => s.codec_type === 'video'), `В ${asset.path} отсутствует видео`);
      const segments = clips.map(row => {
        const source_in = row.mediaStart ?? 0;
        const rate = row.playbackRate ?? 1;
        const source_out = source_in + row.duration * rate;
        assert(rate > 0 && source_in >= 0 && source_out <= Number(media.format.duration) + frame, `Фрагмент ${row.id} выходит за границы файла`);
        return { ...clipRecord(row), asset_id: asset.id, source_in, source_out, rate };
      });
      asset.display = { status: 'verified', clips: segments };
      if (asset.role === 'screen-recording') recordings.push(...segments);
    }
    if (beat.academy.material === 'screen-recording') assert(recordings.length, `Для ${beat.id} требуется фрагмент записи`);
    if (beat.academy.material === 'footage' && !references.some(a => a.role === 'footage')) {
      warnings.push(`${beat.id}: исходник footage не указан. Сопоставьте изображение с разрешённым источником при просмотре.`);
    }
    const subtitles = rows.filter(r => r.trackKind === 'captions' && r.absStart >= start && r.absStart < end).map(r => {
      assert(within(r), `Субтитр ${r.id} выходит за границу бита`);
      return clipRecord(r);
    });
    const accents = beat.layers.map(layer => {
      const row = rows.find(r => r.elementId === `${beat.id}-${layer.id}` && within(r));
      return { layer_id: layer.id, clip: row ? clipRecord(row) : null };
    });
    return { beat_id: beat.id, start, end, voice, recordings, accents, subtitles, transition: beat.transition, assets: references };
  });
  assert(Math.abs(timeline.duration - end) <= frame / 2, `Длительность композиции ${timeline.duration} с, ожидается ${end} с`);
  const hasAudioClips = rows.some(r => r.kind === 'audio' && r.volume !== 0);
  const expectedAudio = doc.project.expect_audio ?? hasAudioClips;
  assert(expectedAudio || !hasAudioClips, 'project.expect_audio=false расходится с активной аудиодорожкой');
  return { version: 1, beats_sha256: hashFile(localFile(dir, 'beats.json')), fps: doc.project.fps,
    width: info.width, height: info.height, duration: end, expected_audio: expectedAudio, scenes, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { console.log(JSON.stringify(deriveTimeline(fs.realpathSync(process.argv[2])), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
