import fs from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {assert,localFile,readJson,unique,writeJson} from './files.mjs';
import {digest} from './tutorial.mjs';

const read=(dir,name)=>readJson(localFile(dir,name));
const filled=s=>typeof s==='string' && !!s.trim();
const identity=s=>s.trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const nameFor=stage=>'tutorial/'+stage+'-audit.json';
const archive=stage=>'tutorial/'+stage+'-audits';

// Select complete stretches between checkpoints, including the action before a save.
// A wait in a rehearsal need not have its own scene.
function stretches(beats,steps,scenes,report) {
  const anchors=steps.map(s=>beats.findIndex(b=>b.academy.actions.includes(s.id)));
  const ranges=[];
  function add(from,to,reason) {
    const indices=anchors.slice(from,to+1).filter(i=>i>=0);
    const first=indices[0]??0, last=indices.at(-1)??beats.length-1;
    const start=scenes[Math.max(0,first-1)].start;
    const end=scenes[Math.min(scenes.length-1,last+1)].end;
    const hit=ranges.find(r=>r.start<=start && r.end>=end);
    if (hit) hit.checks.push(reason);
    else ranges.push({beat:beats[last].id,start,end,checks:[reason]});
  }
  const boundary=i=>steps.slice(0,i).findLastIndex(s=>s.expect);
  for (const [i,s] of steps.entries()) {
    const phase=s.expect?.phase;
    if (phase==='reopened' || phase==='result' || s.extra_reason) {
      let left=boundary(i);
      if (phase==='reopened') {
        const save=steps.slice(0,i).findLastIndex(x=>x.expect?.phase==='saved' && same(x.target,s.target));
        if (save>0) left=boundary(save);
      }
      const next=steps.findIndex((x,n)=>n>=i && x.expect);
      add(Math.max(0,left),next<0?i:next,s.id);
    }
  }
  const signal=report.audio.drift[0]?.id ?? report.audio.long[0]?.to;
  const i=beats.findIndex(b=>b.id===signal);
  if (i>=0 && !ranges.some(r=>r.start<=scenes[i].start && r.end>=scenes[i].end))
    ranges.push({beat:signal,start:scenes[Math.max(0,i-1)].start,end:scenes[Math.min(i+1,scenes.length-1)].end,checks:['sync']});
  assert(ranges.length,'I02 Нет перехода для проверки результата');
  return ranges;
}

function assignment(dir,report) {
  const {stage,sha256}=report;
  assert(['draft','preview'].includes(stage),'I02 Неверный этап');
  const draft=stage==='draft',base=draft?'draft/current/':'previews/';
  const {beats}=read(dir,'beats.json');
  const {scenes}=read(dir,base+'timeline.json');
  assert(beats.length===scenes.length && beats.every((b,i)=>b.id===(draft?scenes[i].id:scenes[i].beat_id)),
    'I02 Сцены расходятся с каноном');
  const brief=read(dir,'tutorial/brief.json'),plan=read(dir,'recording-plan.json');
  const ranges=stretches(beats,plan.steps,scenes,report);
  const subject=digest(['audit-v1',brief,plan,beats,scenes,report,read(dir,'tutorial/replay.json'),ranges,
    stage==='preview'?draftWarnings(dir):[]]);
  const task={subject,stage,sha256,video:base+(draft?'animatic.mp4':'preview.mp4'),brief};
  return {task,ranges,scenes,beats};
}

function collect(pending,prior) {
  for (const f of prior.findings) {
    if (f.status==='open' && !pending.has(f.id)) pending.set(f.id,f);
    if (f.status==='resolved' && filled(prior.reviewer) && f.verifiedBy===prior.reviewer &&
        filled(f.owner) && identity(f.owner)!==identity(prior.reviewer) &&
        filled(f.resolution) && filled(f.recheck)) pending.delete(f.id);
  }
}

function draftWarnings(dir) {
  const file=localFile(dir,nameFor('draft'));
  return fs.existsSync(file)?readJson(file).findings.filter(f=>f.status==='open'):[];
}

function history(dir,stage) {
  const base=localFile(dir,archive(stage));
  const names=fs.existsSync(base)?fs.readdirSync(base).filter(n=>/^\d+\.json$/.test(n)).sort():[];
  const pending=new Map();
  if (stage==='preview') collect(pending,{findings:draftWarnings(dir)});
  for (const name of names) {
    collect(pending,read(dir,archive(stage)+'/'+name));
  }
  return {pending,number:names.length+1};
}

function savePrior(dir,stage,prior) {
  const {number}=history(dir,stage);
  fs.mkdirSync(localFile(dir,archive(stage)),{recursive:true});
  const name=archive(stage)+'/'+String(number).padStart(6,'0')+'.json';
  fs.writeFileSync(localFile(dir,name),JSON.stringify(prior,null,2)+'\n',{flag:'wx'});
}

export function inheritAudits(dir,from) {
  for (const stage of ['draft','preview']) {
    const {pending}=history(from,stage);
    const file=localFile(from,nameFor(stage));
    if (fs.existsSync(file)) collect(pending,readJson(file));
    if (pending.size) savePrior(dir,stage,{findings:[...pending.values()]});
  }
}

export function prepareAudit(dir,report) {
  const {task,ranges}=assignment(dir,report);
  const {stage}=task;
  const file=localFile(dir,nameFor(stage));
  if (fs.existsSync(file)) {
    const prior=readJson(file);
    if (prior.subject===task.subject) return file;
    savePrior(dir,stage,prior);
  }
  const {pending}=history(dir,stage);
  const findings=[...pending.values()].map(({id,beat,issue,severity,foundBy,owner})=>
    ({id,beat,at:null,issue,severity,foundBy,owner,status:'open'}));
  const transitions=ranges.map(r=>({...r,attempt:'',observed:'',evidence:'',status:'pending'}));
  writeJson(file,{...task,maker:'',reviewer:'',transitions,findings,limitations:[]});
  return file;
}

export function verifyAudit(dir,report) {
  const {task,ranges,scenes,beats}=assignment(dir,report);
  const file=localFile(dir,nameFor(task.stage));
  assert(fs.existsSync(file),'I02 Подготовьте независимое ревью через episode check DIR '+task.stage+' --prepare');
  const audit=readJson(file);
  assert(Object.entries(task).every(([k,v])=>same(audit[k],v)),'I02 Устарело задание. Повторите check --prepare');
  const {maker,reviewer,transitions,findings,limitations}=audit;
  assert(filled(maker) && filled(reviewer) && identity(maker)!==identity(reviewer),
    'I02 Нужен другой рецензент. Укажите исполнителя и рецензента');
  assert(Array.isArray(transitions) && transitions.length===ranges.length && ranges.every((r,i)=>{
    const t=transitions[i];
    return t && Object.keys(r).every(k=>same(r[k],t[k])) && t.status==='pass' &&
      [t.attempt,t.observed,t.evidence].every(filled);
  }),'I02 Повторите переход целиком, запишите действия, наблюдаемый результат и доказательство');
  assert(Array.isArray(findings) && Array.isArray(limitations) && limitations.every(filled),'I02 Проверьте замечания и ограничения');
  unique(findings.map(f=>f.id),'I02');
  const {pending}=history(dir,task.stage);
  for (const f of findings) {
    const scene=scenes[beats.findIndex(b=>b.id===f.beat)];
    assert(scene && Number.isFinite(f.at) && scene.start<=f.at && f.at<scene.end,'I02 Уточните сцену и секунду '+f.id);
    assert(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(f.id) &&
      [f.issue,f.foundBy,f.owner].every(filled) && ['blocker','warning'].includes(f.severity) &&
      ['resolved','open'].includes(f.status),'I02 Неполное замечание '+f.id);
    const old=pending.get(f.id);
    if (old) {
      assert(['foundBy','issue','severity'].every(k=>f[k]===old[k]),'I02 Изменилось исходное замечание '+f.id);
      assert(f.beat===old.beat || !beats.some(b=>b.id===old.beat),'I02 Вернитесь к сцене '+old.beat);
      pending.delete(f.id);
    }
    if (f.status==='resolved') assert(f.verifiedBy===reviewer && identity(f.owner)!==identity(reviewer) &&
      filled(f.resolution) && filled(f.recheck),'I02 Подтвердите исправление на том же фрагменте '+f.id);
    else assert(f.severity!=='blocker','I02 Открыто блокирующее замечание '+f.id);
  }
  assert(!pending.size,'I02 Повторно проверьте замечания '+[...pending.keys()].join(', '));
  return audit;
}
