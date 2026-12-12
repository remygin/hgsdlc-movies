import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';

const root = fileURLToPath(new URL('../..', import.meta.url));
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const check = (condition, message) => { if (!condition) throw Error(message); };
const schema = new Ajv({ allErrors: true }).compile(json(path.join(root, 'contracts/beats.schema.json')));
const modes = {trailer: 'bab', explainer: 'how_it_works', tutorial: 'how_it_works', 'case-study': 'man_in_hole'};
const stages = {
  brief: ['brief.md', 'learning-objectives.md'],
  script: ['beats.json', 'research.md', 'sources.json', 'narrative-strategy.md', 'technical-review.md'],
  visual: ['visual-direction.md', 'recording-plan.json', 'style-studies'],
  preview: ['assets.json', 'assets', 'recordings', 'audio', 'composition', 'previews', 'qa-report.md']
};

function localFile(dir, name) {
  check(typeof name === 'string' && name.trim() && !path.isAbsolute(name) && !name.includes('\\'), 'Некорректный путь ' + name);
  let current = dir;
  for (const part of name.split('/')) {
    check(part && part !== '..' && part !== '.', 'Путь вне эпизода ' + name);
    current = path.join(current, part);
    check(!fs.lstatSync(current, {throwIfNoEntry:false})?.isSymbolicLink(), 'Символическая ссылка ' + name);
  }
  return current;
}
function unique(ids, label) {
  check(ids.every(id => typeof id === 'string' && id.trim()) && new Set(ids).size === ids.length, 'Пустой или повторный ID ' + label);
}
function inspect(dir) {
  const load = name => json(localFile(dir, name));
  const doc = load('beats.json');
  check(schema(doc), 'beats.json ' + JSON.stringify(schema.errors));
  const {beats} = doc;
  unique(beats.map(b => b.id), 'beat');
  const {claims} = load('sources.json');
  unique(claims.map(c => c.id), 'claim');
  for (const c of claims) {
    check(['confirmed','planned','concept','demo','assumption'].includes(c.kind) && c.statement?.trim(), 'Класс/текст ' + c.id);
    check(Array.isArray(c.evidence) && (c.kind === 'assumption' || c.evidence.length > 0), 'Нет источника ' + c.id);
    for (const e of c.evidence) {
      check(e.source?.trim() && e.locator?.trim() && (c.kind !== 'confirmed' || e.revision?.trim()), 'Источник/локатор/версия ' + c.id);
    }
  }
  const plan = load('recording-plan.json');
  check(plan.target === 'platform' && Array.isArray(plan.steps), 'Некорректный recording-plan.json');
  const steps = plan.steps.map(s => s.id);
  unique(steps, 'recording step');
  const manifest = load('assets.json');
  check(manifest.schema_version === 2, 'Версия assets.json');
  unique(manifest.assets.map(a => a.id), 'asset');
  const timings = load('audio/timing.json');
  for (const [id, seconds] of Object.entries(timings)) {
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
    if (a.status === 'ready') check(fs.statSync(file, {throwIfNoEntry:false})?.isFile() && a.license_note?.trim() && a.source?.trim(), 'Файл или происхождение ' + a.id);
  }
  return {doc, timings};
}
function views(dir, save) {
  const {doc, timings} = inspect(dir);
  const documents = {
    'script.md': doc.beats.map(b => '## ' + b.id + ' · ' + b.purpose + '\n\n' + (b.narration || 'Пауза. ' + b.silent_purpose) + '\n\nЦель — ' + b.academy.objective + '\n\nИсточники — ' + (b.academy.claims.join(', ') || '—')),
    'narration.md': doc.beats.map(b => '## ' + b.id + '\n\n' + (b.narration || '[Пауза]')),
    'storyboard.md': doc.beats.map(b => '## ' + b.id + ' · ' + b.academy.material + '\n\n' + b.visual_intent + '\n\nДиктор — ' + (b.narration || '[Пауза]') + '\n\nПлан ' + b.duration + ' с · аудио ' + (timings[b.id] ? timings[b.id] + ' с' : 'не измерено') + ' · переход ' + b.transition + '\n\nДействия — ' + (b.academy.actions.join(', ') || '—') + '\n\nСлои — ' + (b.layers.map(l => l.id + ' (' + l.motion + ')').join(', ') || '—'))
  };
  for (const [name, blocks] of Object.entries(documents)) {
    const file = localFile(dir, name);
    const content = '# ' + doc.project.title + '\n\n<!-- Сгенерировано из beats.json. Изменения вносите в канон. -->\n\n' + blocks.join('\n\n') + '\n';
    if (save) fs.writeFileSync(file, content);
    else check(fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content, 'Обновите представления командой views (' + name + ')');
  }
}
function hashFile(file) {
  const hash = createHash('sha256');
  const buf = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(file, 'r');
  try {
    let n;
    while ((n = fs.readSync(fd, buf)) > 0) hash.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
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
  return hash.digest('hex');
}
function gates(dir, state) {
  check(state.version === 1 && Array.isArray(state.decisions), 'Некорректный журнал решений');
  let parent = 'academy-v1';
  let open = true;
  return Object.keys(stages).map(gate => {
    const event = state.decisions.findLast(e => e.gate === gate);
    const digest = snapshot(dir, gate, parent);
    let status = 'pending';
    if (event) status = !open || event.digest !== digest ? 'stale' : event.decision;
    open &&= status === 'approve';
    parent = digest + ':' + (event?.id || '');
    return {gate, status, digest};
  });
}
function ready(dir, gate) {
  const idx = Object.keys(stages).indexOf(gate);
  check(idx >= 0, 'Неизвестный gate ' + gate);
  for (const files of Object.values(stages).slice(0,idx+1)) {
    for (const name of files.filter(name => /\.(json|md)$/.test(name))) {
      const file = localFile(dir,name);
      check(fs.statSync(file,{throwIfNoEntry:false})?.isFile() && fs.readFileSync(file,'utf8').trim(), 'Отсутствует ' + name);
    }
  }
  if (idx >= 1) views(dir,false);
  if (gate === 'preview') {
    const preview = localFile(dir,'previews/preview.mp4');
    const info = JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=codec_type:format=duration','-of','json',preview],{encoding:'utf8'}));
    check(info.streams?.length === 1 && Number(info.format?.duration) > 0, 'Нет видеопотока в previews/preview.mp4');
  }
}
function decide(dir, [gate, decision, by, comment]) {
  check(Object.hasOwn(stages, gate) && ['approve','rework','reject'].includes(decision) && by?.trim() && comment?.trim(), 'decide DIR brief|script|visual|preview approve|rework|reject "автор" "комментарий"');
  const lock = path.join(dir, '.decision-lock');
  fs.mkdirSync(lock);
  try {
    const file = localFile(dir, 'production-state.json');
    const state = json(file);
    const list = gates(dir, state);
    const idx = list.findIndex(item => item.gate === gate);
    if (decision === 'approve') {
      check(list.slice(0,idx).every(g => g.status === 'approve'), 'Требуется предыдущее актуальное согласование');
      ready(dir,gate);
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
    views(tmp, true);
    fs.renameSync(tmp, dest);
    console.log(dest);
  } finally { if (fs.existsSync(tmp)) fs.rmSync(tmp,{recursive:true}); }
}
try {
  const [cmd, arg, ...args] = process.argv.slice(2);
  if (cmd === 'new') create(arg,args[0]);
  else {
    check(arg, 'episode new|validate|views|status|require|decide');
    const dir = fs.realpathSync(arg);
    if (cmd === 'validate' || cmd === 'views') {
      views(dir, cmd === 'views');
      console.log('OK ' + dir);
    } else if (cmd === 'decide') decide(dir,args);
    else if (cmd === 'status' || cmd === 'require') {
      const status = gates(dir,json(localFile(dir,'production-state.json')));
      if (cmd === 'status') console.table(status.map(({gate,status}) => ({gate,status})));
      else {
        check(status.find(g => g.gate === args[0])?.status === 'approve', 'Нет актуального согласования ' + args[0]);
        ready(dir,args[0]);
      }
    } else throw Error('Неизвестная команда ' + cmd);
  }
} catch (e) { console.error(e.message); process.exitCode = 1; }
