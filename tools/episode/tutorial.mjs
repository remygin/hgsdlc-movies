import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {assert, hashFile, localFile, readJson, unique, writeJson} from './files.mjs';

export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const filled = s => typeof s === 'string' && !!s.trim();
const load = (dir,name) => readJson(localFile(dir,name));
export const enabled = dir => fs.existsSync(localFile(dir,'production-state.json')) &&
  load(dir,'production-state.json').tutorial_controls === 1;

// Only the requirements move with a revision. Approval, observations and media stay behind.
export function initTutorial(dir, from) {
  const state = load(dir,'production-state.json');
  state.tutorial_controls = 1;
  let rules = [];
  if (from) {
    const source = fs.realpathSync(from);
    assert(enabled(source),'--from требует Tutorial с действующими проверками');
    rules = readRules(source);
    checkRules(source,load(source,'beats.json'),load(source,'recording-plan.json'),false);
    state.inherited_controls = {origin:digest(rules),ids:rules.map(r=>r.id)};
  }
  fs.mkdirSync(localFile(dir,'tutorial'));
  writeJson(localFile(dir,'tutorial/brief.json'),{guide:'',path:'',risk:'',outcome:''});
  writeJson(localFile(dir,'tutorial/rules.json'),rules);
  writeJson(localFile(dir,'production-state.json'),state);
}

export function family(beat,doc) {
  if (beat.draft?.terminal || doc.visual?.windows?.[beat.id]) return 'terminal';
  const type = beat.academy.material;
  return ['screenshot','screen-recording'].includes(type) ? 'ui' : type;
}

export function checkBrief(dir,doc) {
  const brief = load(dir,'tutorial/brief.json');
  assert(doc.academy.mode==='tutorial','Режим Tutorial расходится с настройками производства');
  assert(['guide','path','risk','outcome'].every(k=>filled(brief[k])),
    'P01 Заполните tutorial/brief.json — инструкция, короткий путь, риск и проверяемый результат');
  return brief;
}

export function routePlan(plan,brief) {
  const steps = plan.steps;
  const checks = steps.filter(s=>s.expect);
  assert(checks[0]?.expect.phase==='start' && checks.at(-1)?.expect.phase==='result' &&
    steps[0]===checks[0] && steps.at(-1)===checks.at(-1),'P01 Первый и последний шаги должны проверять start и result');
  const result = steps.at(-1).expect;
  assert(checks.filter(s=>s.expect.phase==='result').length===1,'P01 В коротком маршруте нужен один итог');
  assert(result.outcome===brief.outcome && filled(result.equals),'P01 Итог проверки отличается от обещанного результата');
  for (const [i,s] of steps.entries()) {
    if (s.action!=='wait') assert(filled(s.guide) || filled(s.extra_reason),
      'P01 Укажите шаг из инструкции или причину дополнительного действия '+s.id);
    if (s.expect?.phase==='start') {
      assert(!steps.slice(0,i).some(x=>x.action==='fill' && same(x.target,s.target)),
        'P01 Скрытый ввод до проверки исходного значения '+s.id);
    }
    if (s.expect?.phase==='reopened') {
      assert(steps.slice(0,i).some(x=>x.expect?.phase==='saved' && same(x.target,s.target) &&
        x.expect.equals===s.expect.equals),'P01 Нет соответствующего сохранённого состояния для '+s.id);
    }
  }
  return checks;
}

// Record only the digest of a successful comparison. Never log a field's actual content.
export async function observe(item,step) {
  const {read,equals} = step.expect;
  const sample = async () => read==='value' ? item.inputValue() : (await item.innerText()).trim();
  let value = await sample();
  // An existing status element can still contain the previous message during a save.
  if (step.expect.phase!=='start') {
    for (let attempt=0;attempt<30 && value!==equals;attempt++) {
      await new Promise(resolve=>setTimeout(resolve,100));
      value=await sample();
    }
  }
  assert(value===equals,'P01 Состояние не совпало на шаге '+step.id);
  return {id:step.id,sha256:digest(value)};
}

export function checkSequence(doc,plan,brief) {
  const expected=routePlan(plan,brief);
  const shown = [...new Set(doc.beats.flatMap(b=>b.academy.actions))];
  const order = plan.steps.filter(s=>shown.includes(s.id)).map(s=>s.id);
  assert(same(shown,order),'P01 Порядок действий в уроке расходится с репетицией');
  for (const step of plan.steps) {
    assert(shown.includes(step.id) || step.action==='wait','P01 В репетиции есть скрытое действие '+step.id);
  }
  return expected;
}

export function verifyRoute(dir,doc,plan,brief) {
  const expected = checkSequence(doc,plan,brief);
  const pin = load(dir,'platform-lock.json').commit;
  const file = localFile(dir,'tutorial/replay.json');
  assert(fs.existsSync(file),'P01 Нет протокола. Выполните npm run platform -- rehearse DIR');
  const proof = readJson(file);
  assert(pin && proof.ok===true && proof.commit===pin && same(proof.fixture,plan.fixture) &&
    proof.plan_sha256===hashFile(localFile(dir,'recording-plan.json')) &&
    same(proof.actions,plan.steps.map(s=>s.id)) &&
    same(proof.observations,expected.map(s=>({id:s.id,sha256:digest(s.expect.equals)}))),
    'P01 Повторите весь маршрут на текущей фикстуре и pin. Проверьте порядок действий и результат');
  const {claim} = expected.at(-1).expect;
  const fact = load(dir,'sources.json').claims.find(c=>c.id===claim);
  assert(['demo','confirmed'].includes(fact?.kind) && fact.evidence.some(e=>(e.platform_commit || e.revision)===pin) &&
    doc.beats.some(b=>b.academy.claims.includes(claim) && b.academy.actions.includes(expected.at(-1).id)),
    'P01 Свяжите результат с проверенным утверждением и финальным действием '+claim);
  return expected;
}

function readRules(dir) {
  const rules = load(dir,'tutorial/rules.json');
  assert(Array.isArray(rules),'P02 Ожидается массив tutorial/rules.json');
  unique(rules.map(r=>r.id),'P02');
  const inherited = load(dir,'production-state.json').inherited_controls;
  for (const id of inherited?.ids ?? []) assert(rules.some(r=>r.id===id),'P02 Потеряно условие '+id);
  const metrics = localFile(dir,'metrics.json');
  const defects = fs.existsSync(metrics) ? readJson(metrics).defects : null;
  if (Array.isArray(defects)) for (const d of defects.filter(d=>d.regression))
    assert(rules.some(r=>r.id===d.id),'P02 Нет условия для замечания '+d.id);
  return rules;
}

// Handouts referenced by a regression condition belong to the same reviewed revision.
export function ruleFiles(rules) {
  const files=(Array.isArray(rules)?rules:[]).flatMap(r=>Array.isArray(r?.tests)?r.tests:[])
    .map(t=>t?.file).filter(Boolean);
  for (const name of files)
    assert(/^(?:[\w-]+\/)*[\w.-]+\.(?:md|txt|html)$/i.test(name),'P02 Нужен локальный текст памятки');
  return [...new Set(files)].sort();
}

export function checkRules(dir,doc,plan,verify=true) {
  const rules = readRules(dir);
  ruleFiles(rules);
  const coverage = [];
  for (const rule of rules) {
    const fail = msg => 'P02 '+rule.id+' — '+msg;
    assert(filled(rule.reason) && Array.isArray(rule.tests) && rule.tests.length,fail('укажите причину и проверки'));
    const seen = new Set();
    for (const test of rule.tests) {
      assert([test.step,test.scope,test.file].filter(Boolean).length===1,fail('укажите step, scope или file'));
      if (test.step) {
        assert(filled(test.step) && test.target && test.expect && (test.noFill===undefined || typeof test.noFill==='boolean'),
          fail('нужны шаг, локатор и ожидаемое состояние'));
        if (!verify) continue;
        const s = plan.steps.find(s=>s.id===test.step);
        assert(s?.expect && same(test.expect,s.expect) && same(test.target,s.target),
          fail('изменилось проверяемое состояние '+test.step));
        if (test.noFill) assert(!plan.steps.some(x=>x.action==='fill' && same(x.target,s.target)),
          fail('вернулся ввод в поле '+s.id));
        seen.add(s.id);
        continue;
      }
      const {scope,contains,excludes} = test;
      assert(filled(contains)!==filled(excludes),fail('укажите contains или excludes'));
      assert(test.file || filled(scope) || Array.isArray(scope) && scope.length && scope.every(filled),
        fail('проверьте область'));
      if (!verify) continue;
      const matches=text=>filled(contains) ? text.toLowerCase().includes(contains.toLowerCase()) :
        !text.toLowerCase().includes(excludes.toLowerCase());
      if (test.file) {
        assert(matches(fs.readFileSync(localFile(dir,test.file),'utf8')),fail('проверьте '+test.file));
        seen.add(test.file);
        continue;
      }
      const beats = doc.beats.filter(b=>scope==='all' || scope===family(b,doc) ||
        (Array.isArray(scope) && scope.includes(b.id)));
      assert(beats.length && (!Array.isArray(scope) || scope.every(id=>beats.some(b=>b.id===id))),
        fail('проверьте область действия и перенесите ID'));
      for (const b of beats) {
        const text=[b.narration,b.headline,b.draft?.detail,b.draft?.label,...(b.draft?.labels??[]),
          ...(doc.visual?.windows?.[b.id]?.rows??[])].join('\n');
        assert(matches(text),fail('регрессия в '+b.id));
        seen.add(b.id);
      }
    }
    coverage.push({id:rule.id,checked:[...seen]});
  }
  return coverage;
}
