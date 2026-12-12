import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { hashFile, localFile, readJson, schemaCheck } from '../tools/episode/files.mjs';

export const textHash = text => createHash('sha256').update(text, 'utf8').digest('hex');

export function audioDuration(file) {
  const result = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file,pipe',
    '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,channels,sample_rate,duration', '-of', 'json', file],
    { encoding:'utf8', stdio:['ignore','pipe','pipe'] }));
  const stream = result.streams?.[0];
  const duration = Number(stream?.duration);
  if (!Number.isFinite(duration) || duration <= 0 || stream.codec_name !== 'pcm_s16le' ||
      Number(stream.sample_rate) !== 48000 || stream.channels !== 1) {
    throw Error('Ожидается измеримый mono PCM WAV 48 кГц');
  }
  return duration;
}

export function inspectVoice(dir, beats, {requireAll = true} = {}) {
  const errors = [], warnings = [];
  let takes = [];
  const seen = new Set();
  try {
    const file = localFile(dir,'audio/manifest.json');
    if (fs.existsSync(file)) {
      const manifest = readJson(file);
      schemaCheck('voice-manifest', manifest);
      takes = manifest.takes;
    }
    for (const take of takes) {
      try {
        const {beatId} = take;
        if (seen.has(beatId)) throw Error('Повтор ID голоса ' + beatId);
        seen.add(beatId);
        const beat = beats.find(beat => beat.id === beatId);
        if (!beat?.narration.trim() || textHash(beat.narration) !== take.textSha256) throw Error('Устаревшая реплика ' + beatId);
        if (take.path !== 'audio/' + beatId + '.' + take.audioSha256 + '.wav') throw Error('Путь не соответствует дублю ' + beatId);
        const source = localFile(dir, take.path);
        if (hashFile(source) !== take.audioSha256) throw Error('Изменились байты аудио ' + beatId);
        const measured = audioDuration(source);
        if (Math.abs(take.duration - measured) > 0.0001) throw Error('Длительность отличается от FFprobe ' + beatId);
        if (measured - beat.duration > 0.0001) throw Error('Речь выходит за границу бита ' + beatId);
      } catch (e) { errors.push(e.message); }
    }
    if (requireAll) {
      for (const beat of beats) if (beat.narration?.trim() && !seen.has(beat.id)) errors.push('Отсутствует актуальный дубль ' + beat.id);
    }
  } catch (e) { errors.push(e.message); }
  return {takes,errors,warnings};
}
export function assertVoiceReady(dir,doc) {
  const result = inspectVoice(dir,doc.beats);
  if (result.errors.length) throw Error(result.errors.join('\n'));
  return result;
}
