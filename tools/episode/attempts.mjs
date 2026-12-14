import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { assert, hashFile, localFile, readJson, schemaCheck, unique, writeJson } from './files.mjs';
import { gates } from './gates.mjs';
import { digest, enabled } from './tutorial.mjs';

const unknown = 'unknown';
const now = () => new Date().toISOString();
const read = (dir,name) => readJson(localFile(dir,name));
const movies = {draft:'draft/current/animatic.mp4',preview:'previews/preview.mp4',final:'final/final.mp4'};

// Only observed operations are counted. The journal cannot establish whether
// other work or purchases took place outside the Academy commands.
function summarize(rows) {
  const reasons = rows.filter(r=>r.reason!==unknown).length;
  const charges = new Map(), findings = new Map();
  let unpriced = 0;
  for (const r of rows) {
    if (r.defect_id && r.first!==unknown) {
      const first = findings.get(r.defect_id);
      assert(!first || first===r.first,'I04 Разные первые авторы одного замечания');
      findings.set(r.defect_id,r.first);
    }
    if (r.kind!=='voice' || r.reused || r.local) continue;
    if (!r.receipt_sha256) { unpriced++; continue; }
    const previous = charges.get(r.generation_sha256);
    assert(previous===undefined || previous===r.credits,'I04 Разные суммы за одну генерацию');
    charges.set(r.generation_sha256,r.credits);
  }
  const known = [...charges.values()].reduce((a,b)=>a+b,0);
  const successful = kind => rows.filter(r=>r.status==='done' && r.kind===kind);
  const captures = rows.filter(r=>r.kind==='capture');
  const plans = captures.map(r=>r.scope_sha256);
  const voice = rows.filter(r=>r.kind==='voice');
  const drafts = successful('draft').filter(r=>r.rendered);
  const previews = successful('preview');
  const previous = new Set(previews.at(-2)?.media_sha256);
  const current = previews.at(-1)?.media_sha256 ?? [];
  return {
    count:rows.length, pending:rows.filter(r=>r.status==='started').length,
    failed:rows.filter(r=>r.status==='failed').length,
    renders:rows.filter(r=>r.rendered).length, draft_renders:rows.filter(r=>r.kind==='draft' && r.rendered).length,
    preview_renders:rows.filter(r=>r.kind==='preview' && r.rendered).length,
    final_copies:successful('final').length, cache_hits:rows.filter(r=>r.reused).length,
    showings:rows.reduce((n,r)=>n+r.shown.length,0),
    capture_attempts:captures.length, screen_retakes:plans.includes(undefined)?unknown:plans.length-new Set(plans).size,
    rehearsals:rows.filter(r=>r.kind==='rehearse').length,
    voice_attempts:voice.length, voice_reused:voice.filter(r=>r.reused).length,
    draft_regenerations:drafts.reduce((n,r)=>n+r.regenerated,0),
    draft_voice_generated:drafts.reduce((n,r)=>n+r.generated,0),
    draft_voice_reused:drafts.reduce((n,r)=>n+r.reused_takes,0),
    animatic_reused_fraction:drafts.at(-1)?.reused_fraction ?? unknown,
    preview_reused_fraction:previous.size && current.length ?
      current.filter(hash=>previous.has(hash)).length/current.length : unknown,
    paid_receipts:charges.size, known_credits:known, unpriced_voice:unpriced,
    credits:unpriced || !voice.length ? unknown : known,
    attributed:reasons, reason_fraction:rows.length?reasons/rows.length:unknown,
    first_by:Object.fromEntries(['agent','author','external','qa'].map(a=>[a,[...findings.values()].filter(v=>v===a).length]))
  };
}

function verify({rows,summary}) {
  unique(rows.map(r=>r.id),'I04');
  const observed=new Set();
  for (const r of rows) {
    assert(!r.rendered || ['draft','preview'].includes(r.kind) && !r.reused,'I04 Ошибка счёта рендеров');
    assert((r.status==='started')===!r.ended_at && (r.status!=='done' || r.sha256),'I04 Неполная квитанция');
    assert(r.parent_sha256===unknown || observed.has(r.parent_sha256) ||
      (r.kind==='final' && r.parent_sha256===r.sha256),'I04 Неверная родительская версия');
    if (r.status==='done') observed.add(r.sha256);
    if (r.kind==='final' && r.status==='done') assert(r.parent_sha256===r.sha256,'I04 Неверная копия');
    assert(r.shown.every(s=>['draft','preview'].includes(r.kind) && s.sha256===r.sha256),'I04 Неверная запись показа');
    if (r.receipt_sha256) assert(r.kind==='voice' && !r.reused && !r.local && r.generation_sha256 && r.credits!=null,
      'I04 Неполные данные о расходах');
  }
  assert(isDeepStrictEqual(summary,summarize(rows)),'I04 Сводка расходится с журналом попыток');
}

function load(dir) {
  const metrics = schemaCheck('metrics',read(dir,'metrics.json'));
  metrics.attempts ??= {version:1,rows:[],summary:summarize([])};
  verify(metrics.attempts);
  return metrics;
}

export function validateAttempts(dir) {
  if (enabled(dir)) return load(dir).attempts.summary;
}

// One atomic replacement keeps metrics and event history in sync.
function update(dir,change) {
  const lock = localFile(dir,'.attempts-lock');
  fs.mkdirSync(lock);
  const tmp = localFile(dir,'.metrics-'+randomUUID()+'.tmp');
  try {
    const metrics = load(dir);
    const {attempts} = metrics;
    const result = change(attempts.rows,metrics);
    attempts.summary = summarize(attempts.rows);
    verify(attempts);
    writeJson(tmp,schemaCheck('metrics',metrics));
    fs.renameSync(tmp,localFile(dir,'metrics.json'));
    return result;
  } finally {
    fs.rmSync(tmp,{force:true});
    fs.rmdirSync(lock);
  }
}

export function inheritAttempts(dir,from) {
  if (!enabled(dir) || !from || !enabled(from)) return;
  const prior = load(from).attempts.rows;
  update(dir,rows=>{
    assert(!rows.length,'I04 Журнал уже существует');
    rows.push(...prior);
  });
}

function rowFor(rows,id) {
  const row = rows.find(r=>r.id===id);
  assert(row,'I04 Попытка не найдена');
  return row;
}

export function beginAttempt(dir,kind,meta={}) {
  if (!enabled(dir)) return null;
  const id = randomUUID();
  update(dir,rows=>{
    const last = type=>rows.findLast(r=>r.kind===type && r.status==='done' && (!meta.beat || r.beats.includes(meta.beat)));
    const parent = kind==='final' ? last('preview') : last(kind) ?? (kind==='preview'?last('draft'):undefined);
    const row = {id,kind,started_at:now(),status:'started',parent_sha256:parent?.sha256 ?? unknown,
      reason:unknown,first:unknown,beats:meta.beat?[meta.beat]:[],shown:[],rendered:false,reused:false};
    if (kind==='capture' && fs.existsSync(localFile(dir,'recording-plan.json'))) {
      const plan = read(dir,'recording-plan.json');
      if (plan.steps?.length) row.scope_sha256 = digest(plan.steps.map(step=>step.id));
    }
    rows.push(row);
  });
  return {dir,id,meta,set rendered(value) {
    if (value) update(dir,rows=>{
      const row = rowFor(rows,id);
      assert(['draft','preview'].includes(kind) && row.status==='started','I04 Неверный этап рендера');
      row.rendered=true;
    });
  }};
}

function evidence(dir,name,row) {
  const file = localFile(dir,name);
  row.manifest_sha256 = hashFile(file);
  return readJson(file);
}

function movie(dir,row) {
  const {kind} = row;
  row.sha256 = hashFile(localFile(dir,movies[kind]));
  if (kind==='final') {
    const release = evidence(dir,'final/release.json',row);
    assert(release.sha256===row.sha256 && release.preview_sha256===row.sha256,'I04 Выпуск отличается от preview');
    row.parent_sha256 = release.preview_sha256;
    return;
  }
  const draft = kind==='draft';
  const base = draft?'draft/current/':'previews/';
  const report = evidence(dir,base+(draft?'report.json':'qa.json'),row);
  assert((draft?report.sha256['animatic.mp4']:report.preview_sha256)===row.sha256,'I04 SHA видео не совпал');
  const file = localFile(dir,base+'timeline.json');
  const timeline = readJson(file);
  assert((draft?report.sha256['timeline.json']:report.timeline_sha256)===hashFile(file),'I04 Таймлайн изменён');
  row.beats = timeline.scenes.map(s=>draft?s.id:s.beat_id);
  if (draft) {
    const audio = localFile(dir,base+'audio/manifest.json');
    assert(hashFile(audio)===report.sha256['audio/manifest.json'],'I04 Манифест диктора изменён');
    const {takes} = readJson(audio);
    row.generated = takes.filter(t=>!t.reused).length;
    row.reused_takes = takes.length-row.generated;
    row.changed = report.changes.changed;
    row.regenerated = report.changes.regenerated;
    row.reused_fraction = report.changes.reused_fraction;
  } else {
    const hashes = timeline.scenes.flatMap(s=>[s.voice?.sha256,...(s.assets??[]).map(a=>a.sha256)]);
    row.media_sha256 = [...new Set(hashes.filter(Boolean))];
  }
}

function relative(dir,file) {
  return path.isAbsolute(file)?path.relative(dir,file):file;
}

function voice(dir,row,meta) {
  if (meta.file) {
    row.sha256 = hashFile(localFile(dir,relative(dir,meta.file)));
    row.local = true;
    return;
  }
  const take = evidence(dir,'audio/manifest.json',row).takes.find(t=>t.beatId===meta.beat);
  assert(take && hashFile(localFile(dir,take.path))===take.audioSha256,'I04 Неверная запись диктора');
  row.sha256 = take.audioSha256;
  row.local = take.provider==='local' || take.provider==='human';
  const p = take.parameters;
  if (p?.generation_id) row.generation_sha256 = digest(p.generation_id);
  if (p?.sourceSha256) row.source_sha256 = p.sourceSha256;
}

function receipt(dir,row,input) {
  assert(row.kind==='voice' && !row.reused && !row.local && row.generation_sha256,
    'I04 Нужна запись с generation_id без попадания в кэш');
  const file = typeof input==='string' ? localFile(dir,relative(dir,input)) : null;
  const data = file ? readJson(file) : input;
  assert(typeof data.generation_id==='string' && digest(data.generation_id)===row.generation_sha256 &&
    (!data.originalSha256 || data.originalSha256===row.source_sha256) &&
    Number.isFinite(data.credits) && data.credits>=0,'I04 Сверьте ID, исходник и сумму квитанции');
  const hash = file ? hashFile(file) : digest(data);
  assert(!row.receipt_sha256 || row.receipt_sha256===hash,'I04 Квитанция уже привязана');
  row.receipt_sha256=hash;
  row.credits=data.credits;
}

function capture(dir,row,meta) {
  const rehearse = row.kind==='rehearse';
  const name = rehearse?'tutorial/replay.json':relative(dir,meta.file);
  const manifest = evidence(dir,name,row);
  assert(manifest.ok,'I04 Нет успешного протокола');
  row.scope_sha256 ??= digest(manifest.actions);
  if (rehearse) row.sha256 = row.manifest_sha256;
  else {
    row.sha256 = hashFile(localFile(dir,path.join(path.dirname(name),'capture.webm')));
    assert(manifest.files['capture.webm']===row.sha256,'I04 Дубль расходится с протоколом');
  }
}

export function finishAttempt(handle,meta={}) {
  if (!handle) return;
  const {dir,id} = handle;
  meta = {...handle.meta,...meta};
  return update(dir,rows=>{
    const row = rowFor(rows,id);
    assert(row.status==='started','I04 Попытка уже завершена');
    row.status = meta.failed?'failed':'done';
    row.ended_at = now();
    row.rendered ||= meta.rendered===true;
    row.reused = meta.reused===true;
    if (meta.failed) return row;
    if (row.kind==='voice') {
      voice(dir,row,meta);
      if (row.generation_sha256) {
        const prior = rows.find(r=>r!==row && r.status==='done' && r.generation_sha256===row.generation_sha256);
        // The same original can be cut into several different mastered blocks.
        assert(!prior || (row.source_sha256 && prior.source_sha256 ?
          prior.source_sha256===row.source_sha256 : prior.sha256===row.sha256),'I04 Разные оригиналы для одной генерации');
        row.reused ||= !!prior;
      }
      if (meta.receipt) receipt(dir,row,meta.receipt);
    } else if (row.kind==='capture' || row.kind==='rehearse') capture(dir,row,meta);
    else movie(dir,row);
    return row;
  });
}

export function recordShowing(dir,stage,revision,sha256) {
  assert(enabled(dir) && ['draft','preview'].includes(stage),'I04 Выберите draft или preview');
  const gate = stage==='draft'?'script':'preview';
  const active = gates(dir,read(dir,'production-state.json')).find(g=>g.gate===gate);
  assert(active.revision===revision && hashFile(localFile(dir,movies[stage]))===sha256,
    'I04 Показ относится к другой версии');
  return update(dir,rows=>{
    const row = rows.findLast(r=>r.kind===stage && r.status==='done' && r.sha256===sha256);
    assert(row,'I04 Нет успешной попытки для этого SHA');
    const event = {at:now(),revision,sha256};
    row.shown.push(event);
    return event;
  });
}

function knownDefect(dir,metrics,id) {
  if (Array.isArray(metrics.defects) && metrics.defects.some(d=>d.id===id)) return true;
  return ['draft','preview'].some(stage=>{
    const file = localFile(dir,'tutorial/'+stage+'-audit.json');
    const has = source=>readJson(source).findings?.some(f=>f.id===id);
    if (fs.existsSync(file) && has(file)) return true;
    const archive=localFile(dir,'tutorial/'+stage+'-audits');
    return fs.existsSync(archive) && fs.readdirSync(archive)
      .some(name=>/^\d+\.json$/.test(name) && has(localFile(archive,name)));
  });
}

export function attemptsCommand(dir,args=[]) {
  assert(enabled(dir),'I04 Нужен Tutorial с tutorial_controls=1');
  const [command='summary',id,reason,first,defect,beats] = args;
  if (command==='summary' || command==='list') {
    assert(args.length<=1,'I04 Лишние аргументы');
    const data = load(dir).attempts;
    return command==='list'?data.rows:data.summary;
  }
  if (command==='shown' && args.length===4) return recordShowing(dir,id,reason,first);
  return update(dir,(rows,metrics)=>{
    const row = rowFor(rows,id);
    if (command==='receipt' && args.length===3) receipt(dir,row,reason);
    else {
      assert(command==='attribute' && args.length>=4 && args.length<=6,
        'I04 attribute ID REASON FIRST [DEFECT_ID|-] [BEAT_ID,BEAT_ID]');
      if (defect && defect!=='-') {
        assert(knownDefect(dir,metrics,defect),'I04 Нет такой находки в метриках или аудите');
        row.defect_id = defect;
      } else if (defect==='-') delete row.defect_id;
      if (beats) {
        const ids = read(dir,'beats.json').beats.map(b=>b.id);
        row.range = beats.split(',');
        assert(row.range.every(b=>ids.includes(b) || row.beats.includes(b)),'I04 Неизвестный бит');
      }
      row.reason=reason;
      row.first=first;
    }
    return row;
  });
}
