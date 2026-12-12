import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {assert, hashFile, localFile, readJson, root, writeJson} from '../tools/episode/files.mjs';
import {audioDuration, synthesisKey, textHash} from './integrity.mjs';

export const profiles = readJson(new URL('./profiles.json', import.meta.url));
const fields = new Set(['profile','beatId','canonicalText','synthesisText','study','voice_id','model_id',
  'parameters','generation_id','credits','originalSha256']);
const isString = value => typeof value === 'string' && value.trim().length > 0;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function checkParameters(value) {
  if (typeof value === 'number') assert(Number.isFinite(value), 'Неверное число в параметрах');
  if (!value || typeof value !== 'object') return;
  for (const [key,item] of Object.entries(value)) {
    assert(!/api[_-]?key|authorization|access[_-]?token|password|secret|url/i.test(key),
      'Уберите ссылки и данные доступа из параметров озвучки');
    checkParameters(item);
  }
}

function identity(request) {
  assert(isObject(request) && Object.keys(request).every(field => fields.has(field)), 'Проверьте поля запроса озвучки');
  const {profile, beatId, canonicalText, synthesisText, study = false, generation_id, credits, originalSha256} = request;
  assert(typeof profile === 'string' && Object.hasOwn(profiles,profile), 'Неизвестный профиль голоса');
  const preset = profiles[profile];
  const {provider, language, voice_id} = preset;
  const {model_id = preset.model_id, parameters = preset.parameters} = request;
  assert(isString(beatId) && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(beatId), 'Неверный ID бита');
  assert(isString(canonicalText) && isString(synthesisText), 'Нужны канон и текст синтеза');
  assert(request.voice_id === undefined || request.voice_id === voice_id, 'Голос отличается от профиля');
  assert(typeof study === 'boolean' && (!study || (request.model_id && request.parameters)),
    'Для пробы явно задайте model_id и parameters');
  assert(isString(model_id) && isObject(parameters), 'Выберите модель и параметры после контрольной начитки');
  assert(study || (model_id === preset.model_id && isDeepStrictEqual(parameters,preset.parameters)),
    'Модель или параметры отличаются от профиля');
  assert(generation_id == null || (isString(generation_id) && /^[a-zA-Z0-9_-]+$/.test(generation_id)), 'Проверьте generation_id');
  assert(credits == null || (Number.isFinite(credits) && credits >= 0), 'Проверьте число кредитов');
  assert(originalSha256 == null || /^[a-f0-9]{64}$/.test(originalSha256), 'Проверьте SHA-256 исходника');
  // The beat ID and provider receipt describe a use, not the sound. A reused take keeps its first receipt.
  checkParameters(parameters);
  return {version:1,provider,language,voice_id,model_id,parameters,canonicalText,synthesisText};
}

const formats = ['-protocol_whitelist','file','-format_whitelist','mp3,wav,aiff,flac,ogg,aac,mov,mp4,m4a,3gp,3g2,mj2,matroska,webm'];
function prepare(dir, source, spec, request, key) {
  const input = path.resolve(source);
  assert(fs.lstatSync(input).isFile(), 'Нужен локальный звуковой файл');
  const originalSha256 = hashFile(input);
  assert(!request.originalSha256 || request.originalSha256 === originalSha256, 'SHA-256 исходника отличается от запроса');
  const {streams,format} = JSON.parse(execFileSync('ffprobe',['-v','error',...formats,'-select_streams','a:0',
    '-show_entries','stream=codec_name,channels,sample_rate:format=format_name','-of','json',input],{encoding:'utf8'}));
  const stream = streams?.[0];
  assert(stream?.codec_name, 'Нет аудиопотока в оригинале');
  const ext = format.format_name.split(',')[0];
  const name = 'original.' + ({mov:'m4a',matroska:'webm'}[ext] || ext);
  const original = localFile(dir,name), wav = localFile(dir,'voice.wav');
  fs.copyFileSync(input,original,fs.constants.COPYFILE_EXCL);
  assert(hashFile(original) === originalSha256 && hashFile(input) === originalSha256, 'Оригинал изменился при копировании');
  execFileSync('ffmpeg',['-v','error','-xerror','-nostdin','-n',...formats,'-i',original,'-map','0:a:0','-vn',
    '-map_metadata','-1','-ar','48000','-ac','1','-c:a','pcm_s16le',wav]);
  const metadata = localFile(dir,'metadata.json');
  writeJson(metadata,{...spec,key,beatId:request.beatId,profile:request.profile,voice:profiles[request.profile].voice,
    generation_id:request.generation_id ?? null,credits:request.credits ?? null,
    textSha256:textHash(spec.canonicalText),synthesisSha256:textHash(spec.synthesisText),
    original:name,originalSha256,sourceFormat:{container:format.format_name,...stream},
    wav:'voice.wav',audioSha256:hashFile(wav),duration:audioDuration(wav)});
  fs.writeFileSync(localFile(dir,'metadata.sha256'),hashFile(metadata)+'\n');
}

// Cache lookup never creates an audio file. Only a supplied local original can populate a miss.
export function cacheVoice(request, source) {
  const spec = identity(request);
  const key = synthesisKey(spec);
  const cache = process.env.ACADEMY_VOICE_CACHE ? path.resolve(process.env.ACADEMY_VOICE_CACHE) : localFile(root,'.local/voice-cache');
  assert(!fs.lstatSync(cache,{throwIfNoEntry:false})?.isSymbolicLink(), 'Кэш не может быть ссылкой');
  const dir = localFile(cache,key);
  let hit = fs.existsSync(dir);
  if (!hit) {
    if (!source) return {hit:false,key};
    fs.mkdirSync(cache,{recursive:true,mode:0o700});
    const temp = fs.mkdtempSync(path.join(cache,'.import-'));
    try {
      prepare(temp,source,spec,request,key);
      // Same filesystem, atomic publication. If another writer won, verify its bytes below.
      try { fs.renameSync(temp,dir); }
      catch (e) {
        if (!['EEXIST','ENOTEMPTY'].includes(e.code)) throw e;
        hit = true;
      }
    } finally { fs.rmSync(temp,{recursive:true,force:true}); }
  }
  const metadata = localFile(dir,'metadata.json');
  assert(hashFile(metadata) === fs.readFileSync(localFile(dir,'metadata.sha256'),'utf8').trim(), 'Повреждены метаданные кэша');
  const record = readJson(metadata);
  assert(record.key === key && Object.keys(spec).every(field => isDeepStrictEqual(spec[field],record[field])),
    'Метаданные не соответствуют запросу');
  const original = localFile(dir,record.original), wav = localFile(dir,record.wav);
  assert(hashFile(original) === record.originalSha256 && hashFile(wav) === record.audioSha256 &&
    record.duration === audioDuration(wav), 'Повреждён исходник или WAV в кэше');
  assert((!source || hashFile(source) === record.originalSha256) &&
    ['generation_id','credits','originalSha256'].every(field => request[field] == null || request[field] === record[field]),
    'Для этого запроса уже сохранён другой дубль или расход');
  return {...record,beatId:request.beatId,hit,original,wav,metadata};
}
