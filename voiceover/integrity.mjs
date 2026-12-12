import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { assert, hashFile, localFile, readJson, schemaCheck } from '../tools/episode/files.mjs';

export const textHash = text => createHash('sha256').update(text, 'utf8').digest('hex');

// Keep the receipt reproducible from the episode alone, even when the Academy profile changes.
export function synthesisKey({provider,language,voice_id,model_id,parameters,canonicalText,synthesisText}) {
  const sorted = value => {
    if (Array.isArray(value)) return value.map(sorted);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key,sorted(value[key])]));
  };
  return textHash(JSON.stringify(sorted({version:1,provider,language,voice_id,model_id,parameters,canonicalText,synthesisText})));
}

function verifyProfile(take,beat) {
  const p = take.parameters;
  if (!Object.hasOwn(p,'cacheKey') && !Object.hasOwn(p,'profile')) return;
  const key = synthesisKey({provider:p.sourceProvider,language:p.language,voice_id:p.voice_id,model_id:p.model_id,
    parameters:p.synthesisParameters,canonicalText:beat.narration,synthesisText:p.synthesisText});
  assert(key === p.cacheKey && p.synthesisSha256 === textHash(p.synthesisText) &&
    (p.masterSha256 ?? p.decodedSha256) === take.audioSha256 &&
    ((p.profile === 'draft' && take.provider === 'local') ||
     (p.profile === 'production' && take.provider === 'file')),
    'Изменились параметры синтеза ' + beat.id);
}

export function audioDuration(file) {
  const result = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-format_whitelist', 'wav',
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
        verifyProfile(take,beat);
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
