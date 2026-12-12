import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { hashReferencedActions, validateReview, reviewTarget, reviewed } from './reviews.mjs';
import { root, unique, localFile, readJson as json, writeJson, hashFile, assert as check, schemaCheck } from './files.mjs';

import { verifyCaptures } from './captures.mjs';
import { textHash } from '../../voiceover/integrity.mjs';
import { checkAiSpelling } from '../terminology/check.mjs';

const modes = {trailer: 'bab', explainer: 'how_it_works', tutorial: 'how_it_works', 'case-study': 'man_in_hole'};
const stages = {
  brief: ['brief.md', 'learning-objectives.md'],
  script: ['beats.json', 'research.md', 'sources.json', 'narrative-strategy.md', 'platform-lock.json', 'technical-review.md', 'technical-review.json'],
  visual: ['visual-direction.md', 'recording-plan.json', 'style-studies'],
  preview: ['assets.json', 'assets', 'recordings', 'audio', 'composition', 'previews', 'qa-report.md', 'video-review.json']
};

function evidencePlatformCommit(evidence) {
  const revisionSha = /^[a-f0-9]{40}$/i.test(evidence.revision ?? '') ? evidence.revision.toLowerCase() : undefined;
  check(!revisionSha || !evidence.platform_commit || evidence.platform_commit === revisionSha,
    'Разные SHA платформы в revision и platform_commit: ' + evidence.locator);
  return evidence.platform_commit ?? revisionSha;
}

function inspect(dir) {
  const load = name => json(localFile(dir, name));
  const contract = name => schemaCheck(name, load(name + '.json'));
  const doc = contract('beats');
  validateState(load('production-state.json'));
  for (const kind of ['technical', 'video']) validateReview(load(kind + '-review.json'), kind);
  const lock = contract('platform-lock');
  if (lock.commit) {
    const current = lock.history.at(-1);
    check(current?.commit === lock.commit && current.version === lock.version, 'platform-lock.history не соответствует закреплённой версии');
  } else check(lock.history.length === 0 && lock.version === null, 'Незавершённый platform-lock');
  const {beats} = doc;
  unique(beats.map(b => b.id), 'beat');
  const seconds = beats.reduce((sum, beat) => sum + beat.duration, 0);
  check(Math.abs(seconds - doc.project.target_duration) <= 1 / doc.project.fps + 1e-8, 'Сумма длительностей битов отличается от target_duration более чем на один кадр');
  const {claims} = contract('sources');
  unique(claims.map(c => c.id), 'claim');
  for (const c of claims) {
    check(c.kind === 'assumption' || c.evidence.length > 0, 'Нет источника ' + c.id);
    for (const evidence of c.evidence) {
      const commit = evidencePlatformCommit(evidence);
      check(!c.platform_commit || !commit || commit === c.platform_commit,
        'SHA платформы в свидетельстве расходится с карточкой ' + c.id + ': ' + evidence.locator);
    }
  }
  const plan = contract('recording-plan');
  check(plan.target === 'platform', 'Эпизод требует recording-plan.target=platform');
  const steps = plan.steps.map(s => s.id);
  unique(steps, 'recording step');
  const manifest = contract('assets');
  unique(manifest.assets.map(a => a.id), 'asset');
  const voiceFile = localFile(dir, 'audio/manifest.json');
  let timings;
  if (fs.existsSync(voiceFile)) {
    const {takes} = schemaCheck('voice-manifest', json(voiceFile));
    unique(takes.map(take => take.beatId), 'voice beat');
    const lines = new Map(beats.map(beat => [beat.id, textHash(beat.narration)]));
    timings = Object.fromEntries(takes.filter(take => take.textSha256 === lines.get(take.beatId))
      .map(take => [take.beatId, take.duration]));
  } else {
    const legacy = localFile(dir, 'audio/timing.json');
    timings = fs.existsSync(legacy) ? json(legacy) : {};
    for (const [id, seconds] of Object.entries(timings))
      check(beats.some(b => b.id === id) && (seconds === null || Number.isFinite(seconds) && seconds > 0), 'Некорректная длительность ' + id);
  }
  for (const beat of beats) {
    unique(beat.layers.map(l => l.id), beat.id + '.layers');
    for (const id of beat.academy.claims) check(claims.some(c => c.id === id), 'Неизвестное утверждение ' + id);
    for (const id of beat.academy.actions) check(steps.includes(id), 'Неизвестное действие ' + id);
    for (const id of beat.academy.artifacts) check(manifest.assets.some(a => a.id === id && a.beat_id === beat.id), 'Неизвестный материал ' + id);
  }
  for (const a of manifest.assets) {
    const b = beats.find(b => b.id === a.beat_id);
    check(b && (!a.layer_id || b.layers.some(l => l.id === a.layer_id)), 'Привязка материала ' + a.id);
    check(['planned','ready','rejected','missing'].includes(a.status), 'Статус материала ' + a.id);
    const file = localFile(dir, a.path);
    check(/^(assets|recordings|audio|composition|style-studies)\//.test(a.path), 'Путь материала вне каталогов производства ' + a.path);
    if (a.status === 'ready') {
      const stat = fs.statSync(file, {throwIfNoEntry:false});
      check(stat?.isFile() && stat.size && a.license_note?.trim() && a.source?.trim(), 'Файл или происхождение ' + a.id);
    }
  }
  return {doc, timings, claims, manifest, lock};
}
function views(dir, save, model = inspect(dir), stage = null) {
  const {doc, timings} = model;
  const documents = {
    'script.md': doc.beats.map(b => '## ' + b.id + ' · ' + b.purpose + '\n\n' + (b.narration || 'Пауза. ' + b.silent_purpose) + '\n\nЦель — ' + b.academy.objective + '\n\nИсточники — ' + (b.academy.claims.join(', ') || '—')),
    'narration.md': doc.beats.map(b => '## ' + b.id + '\n\n' + (b.narration || '[Пауза]')),
    'storyboard.md': doc.beats.map(b => '## ' + b.id + ' · ' + b.academy.material + '\n\n' + b.visual_intent + '\n\nДиктор — ' + (b.narration || '[Пауза]') + '\n\nПлан ' + b.duration + ' с · аудио ' + (timings[b.id] ? timings[b.id] + ' с' : 'не измерено') + ' · переход ' + b.transition + '\n\nДействия — ' + (b.academy.actions.join(', ') || '—') + '\n\nСлои — ' + (b.layers.map(l => l.id + ' (' + l.motion + ')').join(', ') || '—'))
  };
  for (const [name, blocks] of Object.entries(documents)) {
    const file = localFile(dir, name);
    const content = '# ' + doc.project.title + '\n\n<!-- Сгенерировано из beats.json. Изменения вносите в канон. -->\n\n' + blocks.join('\n\n') + '\n';
    if (save) fs.writeFileSync(file, content);
    else {
      if (stage === 'script' && name === 'storyboard.md') continue;
      const actual = fs.existsSync(file) && fs.readFileSync(file, 'utf8');
      // Gate 3 precedes voice recording. The audio measurement in this view can change afterwards.
      const compare = text => stage === 'visual' && name === 'storyboard.md' && text
        ? text.replace(/ · аудио (?:не измерено|[0-9.e+-]+ с) · переход /g, ' · переход ') : text;
      check(compare(actual) === compare(content), 'Обновите представления командой views (' + name + ')');
    }
  }
}
function snapshot(dir, gate, parent) {
  const hash = createHash('sha256');
  hash.update(parent);
  function visit(name) {
    const file = localFile(dir, name);
    const stat = fs.statSync(file, {throwIfNoEntry:false});
    // Empty production folders can disappear in a fresh Git checkout.
    if (!stat && !name.includes('/') && !name.includes('.')) return;
    if (stat?.isDirectory()) {
      const caches = new Set(['.DS_Store','.hyperframes','.thumbnails','.waveform-cache']);
      for (const child of fs.readdirSync(file).filter(x=>!caches.has(x)).sort()) visit(name + '/' + child);
    } else {
      hash.update(JSON.stringify([name,stat?.isFile() ? hashFile(file) : 'missing']));
    }
  }
  for (const name of stages[gate]) visit(name);
  if (gate === 'script') hashReferencedActions(hash, dir);
  return hash.digest('hex');
}
function gates(dir, state) {
  validateState(state);
  // A v1 decision remains in the history. It cannot authorize hardened production.
  let parent = 'academy-gates-v2';
  let open = true;
  return Object.keys(stages).map(gate => {
    const event = state.decisions.findLast(e => e.gate === gate);
    const digest = snapshot(dir, gate, parent);
    let status = 'pending';
    if (event) status = !open || event.digest !== digest ? 'stale' : event.decision;
    open &&= status === 'approve';
    parent = digest + ':' + (event?.id || '');
    // Bind outstanding replies to one local episode and gate, without changing historical digests.
    const revision = createHash('sha256').update(JSON.stringify([dir, gate, digest, event?.id ?? null])).digest('hex');
    return {gate, status, digest, revision};
  });
}
function validateState(state) {
  schemaCheck('production-state', state);
  unique(state.decisions.map(e => e.id), 'decision');
  for (const e of state.decisions) check(Number.isFinite(Date.parse(e.at)), 'Некорректная дата решения');
}
// Measurements are optional for older episodes and never enter a gate snapshot.
function validateMetrics(dir) {
  const file = localFile(dir, 'metrics.json');
  if (!fs.existsSync(file)) return;
  const data = schemaCheck('metrics', json(file));
  let last = -Infinity;
  for (const date of [data.started_at, data.preview_ready_at, data.accepted_at]) {
    if (date === 'unknown') continue;
    const time = Date.parse(date);
    check(time >= last && new Date(time).toISOString() === date.replace(/(\d\d:\d\d:\d\d)Z$/, '$1.000Z'),
      'metrics: проверьте даты начала, готовности и принятия');
    last = time;
  }
  if (Array.isArray(data.defects)) unique(data.defects.map(d => d.id), 'defect');
}
function prose(dir, name) {
  const file = localFile(dir, name);
  const raw = fs.readFileSync(file, 'utf8');
  const text = raw.replace(/<!--[\s\S]*?-->/g, '').trim();
  const original = fs.readFileSync(path.join(root, 'templates/episode', name), 'utf8').trim();
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  check(lines.some(line => !original.split(/\r?\n/).includes(line)), 'Заполните ' + name);
  return text;
}
function sections(dir, name, titles) {
  const text = prose(dir, name);
  const parts = new Map();
  let current;
  for (const line of text.split(/\r?\n/)) {
    if (/^## /.test(line)) {
      current = line.slice(3).trim();
      check(!parts.has(current), 'Повтор раздела ' + name + ': ' + current);
      parts.set(current, []);
    } else if (current && !line.startsWith('#') && line.trim()) parts.get(current).push(line.trim());
  }
  for (const title of titles) check(parts.get(title)?.length, 'Заполните раздел ' + name + ': ' + title);
}
function readyScript(dir, model, notices) {
  const {doc, claims, lock} = model;
  const spelling = checkAiSpelling(doc);
  check(!spelling.length, spelling.join('\n'));
  check(lock.commit && lock.version, 'Закрепите платформу в platform-lock.json');
  const blank = json(path.join(root, 'templates/episode/beats.json'));
  check(doc.project.topic !== blank.project.topic, 'Укажите тему эпизода в beats.json');
  for (const name of ['research.md', 'narrative-strategy.md', 'technical-review.md']) prose(dir, name);
  for (const b of doc.beats) {
    check(b.academy.objective !== blank.beats[0].academy.objective && b.visual_intent !== blank.beats[0].visual_intent,
      'Заполните цель и визуальный замысел ' + b.id);
    const ui = ['screen-recording', 'screenshot'].includes(b.academy.material) || b.academy.actions.length > 0;
    const needsEvidence = ui || b.academy.requires_evidence || ['code', 'chart'].includes(b.academy.material);
    const linked = claims.filter(c => b.academy.claims.includes(c.id));
    if (ui) {
      check(linked.some(c => ['confirmed', 'demo'].includes(c.kind) &&
        c.evidence.some(e => evidencePlatformCommit(e) === lock.commit)),
        'Требуется источник поведения UI на закреплённой версии для ' + b.id);
    } else if (needsEvidence) {
      check(linked.some(c => c.evidence.length && c.kind !== 'assumption'), 'Требуется технический источник для ' + b.id);
    }
    if (!linked.length && !needsEvidence) notices.push('MANUAL Вручную подтвердите отсутствие существенных технических утверждений в ' + b.id);
  }
  const required = new Set(['scope']);
  if (doc.beats.some(b => b.academy.claims.length || b.academy.requires_evidence)) required.add('sources');
  if (doc.beats.some(b => b.academy.actions.length || ['screen-recording','screenshot'].includes(b.academy.material))) required.add('product-behavior');
  reviewed(dir, 'technical', notices, required);
}
function readyVisual(dir) {
  const text = prose(dir, 'visual-direction.md');
  const studies = new Set();
  for (const match of text.matchAll(/!?\[[^\]\n]*\]\(<?(style-studies\/[^)<>]+)>?\)/g)) {
    const name = decodeURIComponent(match[1]);
    const file = localFile(dir, name);
    const stat = fs.statSync(file, {throwIfNoEntry:false});
    check(stat?.isFile() && stat.size, 'Нет визуального образца ' + name);
    studies.add(hashFile(file));
  }
  check(studies.size >= 2, 'Предъявите два различных локальных образца из style-studies/ в visual-direction.md');
}
async function ready(dir, gate) {
  const idx = Object.keys(stages).indexOf(gate);
  check(idx >= 0, 'Неизвестный gate ' + gate);
  const model = inspect(dir);
  const notices = [];
  sections(dir, 'brief.md', ['Тема и границы', 'Зритель', 'Ожидаемый результат', 'Формат и ограничения']);
  sections(dir, 'learning-objectives.md', ['Предварительные знания', 'Цель', 'Проверка результата']);
  if (idx >= 1) {
    views(dir, false, model, gate);
    readyScript(dir, model, notices);
  }
  if (idx >= 2) readyVisual(dir);
  if (idx === 3) {
    prose(dir, 'qa-report.md');
    for (const b of model.doc.beats) {
      if (['screen-recording','screenshot','footage'].includes(b.academy.material))
        check(b.academy.artifacts.length, 'Нет материала для визуального ряда ' + b.id);
      for (const id of b.academy.artifacts)
        check(model.manifest.assets.find(a => a.id === id)?.status === 'ready', 'Материал не готов ' + id);
    }
    const captureWarnings = verifyCaptures(dir, model.doc, model.manifest.assets);
    notices.push(...captureWarnings.map(w => 'WARNING ' + w));
    const {assertVoiceReady} = await import('../../voiceover/integrity.mjs');
    const voice = assertVoiceReady(dir, model.doc);
    notices.push(...voice.warnings.map(w => 'WARNING ' + w));
    const {verifyMachineQa} = await import('./qa.mjs');
    verifyMachineQa(dir);
    const required = new Set(['content', 'visual', 'media']);
    if (model.doc.beats.some(b => b.narration.trim())) required.add('narration');
    if (model.doc.beats.some(b => b.academy.claims.length)) required.add('technical');
    reviewed(dir, 'video', notices, required);
  }
  for (const notice of notices) console.error(notice);
}
async function decide(dir, [gate, decision, by, comment, ...options]) {
  check(Object.hasOwn(stages, gate) && ['approve','rework','reject'].includes(decision) && by?.trim() && comment?.trim(), 'decide DIR brief|script|visual|preview approve|rework|reject "автор" "комментарий"');
  check(!options.length || (options.length === 2 && options[0] === '--expect' && options[1]), 'decide: ожидается --expect REVISION');
  const lock = path.join(dir, '.decision-lock');
  fs.mkdirSync(lock);
  try {
    const file = localFile(dir, 'production-state.json');
    const state = json(file);
    const list = gates(dir, state);
    const idx = list.findIndex(item => item.gate === gate);
    check(!options.length || options[1] === list[idx].revision, 'Изменились материалы или решение. Повторно сверьте предъявленную ревизию.');
    if (decision === 'approve') {
      check(list.slice(0,idx).every(g => g.status === 'approve'), 'Требуется предыдущее актуальное согласование');
      await ready(dir,gate);
      check(gates(dir, state)[idx].digest === list[idx].digest, 'Материалы изменились во время проверки готовности');
    }
    state.decisions.push({id:randomUUID(), gate, decision, by, comment, at:new Date().toISOString(), digest:list[idx].digest});
    const tmp = file + '.' + randomUUID();
    writeJson(tmp, state);
    fs.renameSync(tmp, file);
  } finally { fs.rmdirSync(lock); }
}
function create(id, mode) {
  check(/^EP-\d{3,}-[a-z0-9][a-z0-9-]*$/.test(id) && Object.hasOwn(modes, mode), 'new EP-001-name trailer|explainer|tutorial|case-study');
  const episodes = path.join(root,'episodes');
  const dest = path.join(episodes,id);
  check(!fs.existsSync(dest), 'Эпизод уже существует');
  const tmp = fs.mkdtempSync(path.join(episodes,'.new-'));
  try {
    fs.cpSync(path.join(root,'templates/episode'),tmp,{recursive:true});
    for (const d of ['assets','recordings','audio','composition','previews','final','style-studies']) fs.mkdirSync(path.join(tmp,d),{recursive:true});
    const file = path.join(tmp,'beats.json');
    const doc = json(file);
    doc.project.title = id;
    doc.academy = {mode,arc:modes[mode]};
    writeJson(file, doc);
    const metrics = path.join(tmp, 'metrics.json');
    writeJson(metrics, {...json(metrics), started_at:new Date().toISOString()});
    views(tmp, true);
    fs.renameSync(tmp, dest);
    console.log(dest);
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp,{recursive:true}); }
}
try {
  const [cmd, arg, ...args] = process.argv.slice(2);
  if (cmd === 'new') create(arg,args[0]);
  else {
    check(arg, 'episode new|validate|views|ready|status|require|decide|review-target');
    const dir = fs.realpathSync(arg);
    if (cmd === 'validate' || cmd === 'views') {
      views(dir, cmd === 'views');
      if (cmd === 'validate') validateMetrics(dir);
      console.log('OK ' + dir);
    } else if (cmd === 'ready') {
      await ready(dir,args[0]);
      console.log('READY ' + args[0]);
    } else if (cmd === 'review-target') console.log(reviewTarget(dir,args[0]));
    else if (cmd === 'decide') await decide(dir,args);
    else if (cmd === 'status' || cmd === 'require') {
      const status = gates(dir,json(localFile(dir,'production-state.json')));
      if (cmd === 'status' && args[0] === '--json') console.log(JSON.stringify(status,null,2));
      else if (cmd === 'status') console.table(status.map(({gate,status}) => ({gate,status})));
      else {
        check(status.find(g => g.gate === args[0])?.status === 'approve', 'Нет актуального согласования ' + args[0]);
        await ready(dir,args[0]);
      }
    } else throw Error('Неизвестная команда ' + cmd);
  }
} catch (e) { console.error(e.message); process.exitCode = 1; }
