import fs from 'node:fs';
import os from 'node:os';
import { scriptContext } from '../../tools/episode/gates.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../..',import.meta.url));
export const get = (dir,name) => JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
export const put = (dir,name,data) => fs.writeFileSync(path.join(dir,name),JSON.stringify(data,null,2)+'\n');
export const write = (dir,name,text) => fs.writeFileSync(path.join(dir,name),text);
export function cli(script, args, {cwd=root,ok=true,env=process.env}={}) {
  const result = spawnSync(process.execPath,[path.join(cwd,script),...args],{cwd,encoding:'utf8',env,maxBuffer:32*1024*1024});
  const output = (result.stdout || '') + (result.stderr || '');
  assert.equal(result.error,undefined);
  if (ok) assert.equal(result.status,0,output);
  else assert.ok(result.status !== null && result.status !== 0, 'Ожидался отказ, получено: ' + output);
  return output.trim();
}
export const episode = (dir,cmd,...args) => cli('tools/episode/episode.mjs',[cmd,dir,...args]);
export const deny = (dir,cmd,...args) => cli('tools/episode/episode.mjs',[cmd,dir,...args],{ok:false});
export const revision = (dir,gate) => JSON.parse(episode(dir,'status','--json')).find(g=>g.gate===gate).revision;
export const decision = (dir,gate,outcome='approve') => episode(dir,'decide',gate,outcome,'Тестовый пользователь',
  'Синтетическое решение одноразовой фикстуры','--expect',revision(dir,gate));

// Model a historical receipt on disk. No CLI switch exists to issue this receipt today.
export function legacyScript(dir) {
  assert.ok(path.basename(dir).startsWith('academy-regression-'));
  episode(dir,'ready','draft');
  const state=get(dir,'production-state.json');
  assert.deepEqual(state.decisions.map(e=>e.gate),['brief']);
  state.decisions.push({id:'archived-script',gate:'script',decision:'approve',by:'Тест',
    comment:'Архивная тестовая фикстура',at:'2026-01-02T00:00:00Z',digest:scriptContext(dir).inputs});
  put(dir,'production-state.json',state);
  episode(dir,'require','script');
}
export function temp(t, prefix='academy-regression-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),prefix));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
export function blank(t) {
  const dir = temp(t);
  fs.cpSync(path.join(root,'templates/episode'),dir,{recursive:true});
  for (const sub of ['style-studies','assets','recordings','audio','composition','previews','final']) fs.mkdirSync(path.join(dir,sub),{recursive:true});
  return dir;
}
export function fillBrief(dir) {
  for (const [file,answers] of [
    ['brief.md',['Техническая проверка экспорта','Монтажёр, проверяющий тестовый файл','Увидеть контрольный кадр','Локальный тест в 16:9']],
    ['learning-objectives.md',['Монтажёр знает, где открыть preview','Прочитать контрольный титр','Сравнить текст с каноном']]
  ]) {
    let n=0;
    const template=fs.readFileSync(path.join(root,'templates/episode',file),'utf8');
    write(dir,file,template.replace(/^## .+$/gm,h=>h+'\n\n'+answers[n++]));
  }
}
export function fillScript(dir) {
  const doc = get(dir,'beats.json');
  doc.project.title = 'Проверка титра'; doc.project.topic='Технический тест экспорта'; doc.project.target_duration=4;
  const beat=doc.beats[0];
  Object.assign(beat,{duration:4,headline:'Проверка',purpose:'Проверить титр',visual_intent:'Один читаемый контрольный титр',silent_purpose:'Пауза для чтения'});
  beat.academy.objective='Прочитать контрольный титр';
  put(dir,'beats.json',doc);
  // A synthetic lock exercises contract logic without a network or a real product claim.
  const lock=get(dir,'platform-lock.json');
  lock.commit='a'.repeat(40); lock.version='0.0.1'; lock.history=[{commit:lock.commit,version:lock.version,at:'2026-01-01T10:00:00Z'}];
  put(dir,'platform-lock.json',lock);
  write(dir,'research.md','# Наблюдение\n\nИсточник титра — синтетическая техническая фикстура.\n');
  write(dir,'narrative-strategy.md','# Стратегия\n\nОдин контрольный кадр для проверки экспорта.\n');
  write(dir,'technical-review.md','# Проверка\n\nТехническая фикстура не заявляет продуктовую функциональность.\n');
  episode(dir,'views');
}
export function review(dir,kind) {
  const areas = kind === 'technical' ? ['sources','product-behavior','scope'] : ['content','technical','narration','visual','media'];
  const checksum=episode(dir,'review-target',kind);
  assert.match(checksum,/^[a-f0-9]{64}$/);
  put(dir,kind+'-review.json',{version:1,subject_sha256:checksum,
    ...(kind==='video' ? {input_sha256:get(dir,'previews/qa.json').input_sha256} : {}),reviewer:'Регрессионная фикстура',
    checks:areas.map(area=>({area,status:'pass',evidence:'Синтетический ответ тестового рецензента для области '+area})),findings:[]});
}
export function fillVisual(dir) {
  write(dir,'style-studies/a.html','<p>А. Титр в центре</p>');
  write(dir,'style-studies/b.html','<p>Б. Титр слева</p>');
  write(dir,'visual-direction.md','# Технические варианты\n\n[Центр](style-studies/a.html) и [Слева](style-studies/b.html). Для фикстуры выбран первый вариант.\n');
}
export function prepared(t) {
  const dir=blank(t);
  fillBrief(dir); fillScript(dir); review(dir,'technical'); fillVisual(dir);
  return dir;
}
