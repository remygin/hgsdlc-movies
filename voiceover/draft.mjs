import fs from 'node:fs';
import path from 'node:path';
import childProcess from 'node:child_process';
import {assert, hashFile, localFile, readJson, root, writeJson} from '../tools/episode/files.mjs';
import {profiles} from './cache.mjs';
import {audioDuration, synthesisKey, textHash} from './integrity.mjs';

const preset = profiles.draft;
function draftRate(doc) {
  const rate = doc.project.draft_rate ?? 150;
  assert(Number.isInteger(rate) && rate >= 90 && rate <= 220, 'Проверьте темп пробного чтения');
  return rate;
}
const hz = 48000;
const say = '/usr/bin/say';
const {terms} = readJson(path.join(root, 'knowledge/terminology/glossary.json'));
const pronunciation = new Map([['AI', 'эй-ай'], ['API', 'эй-пи-ай'],
  ['MeetingRoom','Ми́тинг Ру́м'], ['GitHub','Гитха́б'], ['Git','Гит'], ['main','мэйн'],
  ['GitVerse','Гитвёрс'], ['OpenSpec','О́пен Спэ́к'], ['qwen','Квэ́н'], ['master','ма́стер'],
  ['Gradle','Грэйдл'], ['Java','Джа́ва'], ['Node.js','Ноуд джей эс'], ['JDK','джей ди кей'],
  ['JAR','джар'], ['Bash','бэш'], ['npm','эн пи эм'], ['OpenSSL','О́пен эс эс э́л'], ['curl','кёрл'],
  ['URL','ю ар эл'], ['SCM','эс си эм'], ['CLI','си эл ай'], ['UP','ап'],
  ['Qwen','Квэ́н'], ['GigaCode','ГигаКо́д'], ['gigacode','ГигаКо́д'],
  ['OpenCode','О́пен Ко́д'], ['opencode','О́пен Ко́д'],
  ['claude','Клод'], ['PUBLISHED','па́блишт']]);
for (const {term, preferred_ru, pronunciation: spoken} of terms) {
  if (['HGSDLC','SDLC','SDD','MCP','ACP'].includes(term)) pronunciation.set(term, spoken);
  if (term === 'HGSDLC' || spoken.replaceAll('\u0301','') === preferred_ru) pronunciation.set(preferred_ru, spoken);
}
const words = [...pronunciation.keys()].sort((a,b) => b.length-a.length)
  .map(s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const term = new RegExp('(?<![\\p{L}\\p{N}_])(' + words.join('|') + ')(?![\\p{L}\\p{N}_])','gu');
const sentenceEnd = /[.!?…][»“"]?$/;

// Each cue is one measured utterance. Keep names and quoted UI labels intact.
function phrases(text, width) {
  assert(!text.includes('[['), 'Уберите управляющие команды say из канона');
  const tokens = text.trim().replace(/\s+/gu,' ')
    .match(/Human Guided SDLC\S*|«[^»]+»\S*|„[^“]+“\S*|\S+/gu)
    .flatMap(token => token.length <= width ? [token] : token.split(' '));
  const lines = [];
  while (tokens.length) {
    let length = 0, count = 0, comma = 0;
    for (const word of tokens) {
      if (length + word.length > width) break;
      length += word.length + 1;
      count++;
      if (sentenceEnd.test(word)) break;
      if (length >= width/2 && /[,;:]$/.test(word)) comma = count;
    }
    assert(count > 0, 'В субтитр не помещается слово или идентификатор. Проверьте реплику');
    if (count < tokens.length && !sentenceEnd.test(tokens[count-1])) {
      if (comma) count = comma;
      else if (count > 2 && (tokens.length === count+1 || tokens[count-1].length <= 2)) count--;
    }
    lines.push(tokens.splice(0, count).join(' '));
  }
  return lines;
}

function request(beat, voice, width, rate) {
  const lines = phrases(beat.narration, width);
  // Milena can pronounce Russian quotation marks as “бэкслэш”. Keep them in captions only.
  const spoken = lines.map(line => line.replace(term, word => pronunciation.get(word)).replace(/[«»„“”]/gu,''));
  const cacheKey = synthesisKey({...preset, voice_id:voice, parameters:{version:1, rate},
    canonicalText:beat.narration, synthesisText:spoken.join('\n')});
  return {beatId:beat.id, textSha256:textHash(beat.narration), cacheKey, voice, rate, lines, spoken};
}

class VoiceUnavailable extends Error {}

function russianVoices() {
  let list;
  try { list = childProcess.execFileSync(say, ['-v','?'], {encoding:'utf8'}); }
  catch { throw Error('Для черновой озвучки нужен локальный русский голос macOS say'); }
  const voices = [...list.matchAll(/^(.+?)\s+ru[_-][A-Z]{2}\s+#/gm)].map(match => match[1].trim());
  assert(voices.length, 'Установите локальный русский голос в macOS. Внешний синтез отключён');
  return [...new Set([preset.voice, ...voices].filter(v => voices.includes(v)))];
}

function ffmpeg(args, input) {
  return childProcess.execFileSync('ffmpeg', ['-v','error','-xerror','-nostdin','-n',...args], {input, maxBuffer:64*1024*1024});
}

function synthesize(base, req) {
  const chunks = [], captions = [];
  let samples = 0;
  for (const [i, text] of req.lines.entries()) {
    const file = localFile(base, i+'.aiff');
    let pcm;
    try {
      childProcess.execFileSync(say, ['-v',req.voice,'-r',String(req.rate),'-o',file], {input:req.spoken[i]});
      pcm = ffmpeg(['-protocol_whitelist','file','-f','aiff','-i',file,'-ac','1','-ar',String(hz),'-f','s16le','pipe:1']);
    } catch (e) {
      if (e.path === 'ffmpeg' && e.code === 'ENOENT') throw e;
      throw new VoiceUnavailable('Не удалось записать ' + req.voice + ' для ' + req.beatId);
    }
    // macOS say can return success with an empty AIFF in a restricted environment.
    let audible = 0, last = 0;
    for (let j=0; j<pcm.length; j+=2) {
      if (Math.abs(pcm.readInt16LE(j)) > 80) { audible++; last = j+2; }
    }
    if (audible < hz/100) throw new VoiceUnavailable('Пустой звук ' + req.voice + '. Проверьте доступ к локальному синтезу macOS');
    const pause = sentenceEnd.test(text) ? 0.35 : 0.15;
    const clip = Buffer.alloc(last + Math.round(pause*hz)*2);
    pcm.copy(clip);
    const start = samples / hz;
    chunks.push(clip);
    samples += clip.length/2;
    captions.push({text, start, end:samples/hz});
    fs.unlinkSync(file);
  }
  const file = localFile(base, 'voice.wav');
  ffmpeg(['-f','s16le','-ar',String(hz),'-ac','1','-i','pipe:0','-c:a','pcm_s16le',file], Buffer.concat(chunks));
  const duration = audioDuration(file);
  assert(Math.abs(duration - samples/hz) < 1/hz, 'Неполная черновая дорожка');
  captions.at(-1).end = duration;
  const data = {textSha256:req.textSha256, cacheKey:req.cacheKey, sha256:hashFile(file), duration, captions, spoken:req.spoken};
  writeJson(localFile(base,'take.json'), data);
  fs.writeFileSync(localFile(base,'take.sha256'),hashFile(localFile(base,'take.json')));
}

function verifyTake(file, take, req) {
  assert(take.cacheKey === req.cacheKey && take.textSha256 === req.textSha256 &&
    Array.isArray(take.spoken) && JSON.stringify(take.spoken) === JSON.stringify(req.spoken),
    'Изменилась черновая реплика ' + req.beatId);
  assert(hashFile(file) === take.sha256 && audioDuration(file) === take.duration, 'Повреждён черновой WAV ' + req.beatId);
  const cues = take.captions;
  assert(Array.isArray(cues) && cues.length === req.lines.length &&
    cues.every(({text,start,end},i) => text === req.lines[i] && start === (i ? cues[i-1].end : 0) &&
      Number.isFinite(end) && end > start) && cues.at(-1).end === take.duration,
    'Неверные субтитры черновой реплики ' + req.beatId);
}

function cachedTake(cache, req) {
  const base = localFile(cache,req.cacheKey);
  const reused = fs.existsSync(base);
  if (!reused) {
    const temp = fs.mkdtempSync(path.join(cache,'.say-'));
    try {
      synthesize(temp,req);
      fs.renameSync(temp,base);
    } finally { fs.rmSync(temp,{recursive:true,force:true}); }
  }
  const meta = localFile(base,'take.json');
  assert(hashFile(meta) === fs.readFileSync(localFile(base,'take.sha256'),'utf8'), 'Повреждён манифест кэша реплики ' + req.beatId);
  const take = readJson(meta);
  const source = localFile(base,'voice.wav');
  verifyTake(source,take,req);
  return {source, take:{...take, beatId:req.beatId, path:'audio/'+take.sha256+'.wav', reused}};
}

function requests(doc, voice) {
  const beats = doc.beats.filter(b => b.narration.trim());
  assert(beats.length, 'Для аниматика нужна дикторская речь');
  return beats.map(b => request(b,voice,doc.project.aspect === '16:9' ? 68 : 45,draftRate(doc)));
}

// The caller checks Gate 1 and the technical review, then publishes this entire scratch directory.
export function draftVoice(dir, tmp, doc) {
  const cache = localFile(dir,'draft/cache');
  fs.mkdirSync(cache,{recursive:true,mode:0o700});
  let failure;
  for (const voice of russianVoices()) {
    let blocks;
    try { blocks = requests(doc,voice).map(req => cachedTake(cache,req)); }
    catch (e) { if (!(e instanceof VoiceUnavailable)) throw e; failure=e; continue; }
    fs.mkdirSync(localFile(tmp,'audio'),{mode:0o700});
    const takes = blocks.map(({source,take}) => {
      const file = localFile(tmp,take.path);
      if (!fs.existsSync(file)) fs.copyFileSync(source,file,fs.constants.COPYFILE_EXCL);
      assert(hashFile(file) === take.sha256, 'Черновой WAV изменился при копировании');
      return take;
    });
    const reused = takes.filter(t => t.reused).length;
    const fallback = voice !== preset.voice;
    if (fallback) console.error('Локальный голос ' + preset.voice + ' недоступен. Черновик озвучен голосом ' + voice);
    const manifest = {version:1,provider:'local',voice,language:'ru',model_id:'say',rate:draftRate(doc),fallback,
      generated:takes.length-reused,reused,takes};
    writeJson(localFile(tmp,'audio/manifest.json'),manifest);
    return manifest;
  }
  throw failure;
}

export function verifyDraftVoice(base, doc) {
  const m = readJson(localFile(base,'audio/manifest.json'));
  const expected = requests(doc,m.voice);
  assert(m.version === 1 && m.provider === 'local' && m.language === 'ru' && m.model_id === 'say' &&
    typeof m.voice === 'string' && m.voice.trim() && m.rate === draftRate(doc) && m.fallback === (m.voice !== preset.voice) &&
    Array.isArray(m.takes) && m.takes.length === expected.length &&
    m.reused === m.takes.filter(t => t.reused).length && m.generated === m.takes.length-m.reused,
    'Проверьте профиль и полноту черновой озвучки');
  for (const [i,req] of expected.entries()) {
    const t = m.takes[i];
    assert(t.beatId === req.beatId && typeof t.reused === 'boolean' &&
      /^[0-9a-f]{64}$/.test(t.sha256) && t.path === 'audio/'+t.sha256+'.wav', 'Неверный дубль ' + req.beatId);
    verifyTake(localFile(base,t.path),t,req);
  }
  return m;
}
