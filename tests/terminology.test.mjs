import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, captionText } from '../tools/terminology/check.mjs';
import { prepared, get, put, episode, review, deny } from './helpers/episode.mjs';

const glossary = JSON.parse(readFileSync(new URL('../knowledge/terminology/glossary.json', import.meta.url)));
const cards = [...glossary.terms, ...glossary.academy_terms];
const narration = 'В сценарии есть шаг согласования.';
const captions = 'WEBVTT\n\n1\n00:00:00.100 --> 00:00:02.500\nВ сценарии есть\nшаг согласования.\n';
function sample() {
  const ui = { key: 'flowEditor.panelFlow', ru: 'Сценарий', en: 'Flow' };
  const doc = { beats: [{ id: 'b01', narration, headline: 'Сценарий' }] };
  const shots = [{ id: 'S01', beat: 'b01', titles: ['Сценарий\n(Flow)'], ui: [ui],
    mentions: [{ term: 'Flow', spoken: 'В сценарии', uiKey: ui.key }] }];
  const locales = { ru: {}, en: {} };
  for (const label of [...cards.map(t => t.ui).filter(Boolean), ...glossary.ui_actions, ui]) {
    const parts = label.key.split('.'), field = parts.pop();
    for (const lang of ['ru', 'en']) {
      const parent = parts.reduce((value, part) => value[part] ??= {}, locales[lang]);
      parent[field] = label[lang];
    }
  }
  return { doc, shots, captions, locales, glossary, commit: glossary.platform_commit };
}

test('the public glossary uses Russian narration even on first mention', () => {
  const fixture = sample();
  fixture.doc.beats = cards.map(t => ({id: t.term, headline: t.preferred_ru, narration: t.voice.first_use}));
  const result = check({ ...fixture, shots: undefined, captions: undefined });
  assert.deepEqual(result.errors, []);
  assert.equal(result.shots, null);
  assert.equal(result.captions, false);
});

test('titles pair the inflected Russian speech with an English equivalent, UI and captions', () => {
  const f = sample();
  f.shots.push({ id: 'S02', titles: ['Другой сценарий', 'Попытка шага (Step Attempt)', 'Кандидат (Challenger)'] });
  const result = check(f);
  assert.deepEqual(result.errors, []);
  assert.equal(result.mentions, 1);
  assert.equal(result.titles, 4);
  assert.equal(result.ui, 1);
});

test('AI node uses a Russian title and preserves the exact product tooltip', () => {
  const f = sample();
  const node = cards.find(t => t.term === 'AI Node');
  assert.equal(node.preferred_ru, 'AI-узел');
  assert.equal(node.ui.ru, 'Инструкция для AI-узла.');
  assert.equal(cards.find(t => t.term === 'AI').pronunciation, 'эй-ай');
  f.shots.push({ id: 'S02', beat: 'b01', titles: ['AI-узел\n(AI Node)', 'AI-агент (AI Agent)'], ui: [node.ui],
    mentions: [{term:'AI Node',spoken:'AI-узла',uiKey:node.ui.key},{term:'AI Agent',spoken:'AI-агенту'}] });
  f.doc.beats[0].narration = 'AI помогает команде. В сценарии есть два AI-узла. Задачу поручили AI-агенту.';
  f.captions = 'WEBVTT\n\n00:00:00.000 --> 00:00:06.000\n' + f.doc.beats[0].narration;
  assert.deepEqual(check(f).errors, []);
});

test('AI rule applies to authored text and captions but preserves verified UI, identifiers and longer words', () => {
  const f = sample();
  f.locales.ru.legacy = 'Помощник ИИ';
  f.locales.en.legacy = 'AI assistant';
  f.shots[0].ui.push({key:'legacy', ru:'Помощник ИИ', en:'AI assistant'});
  f.shots[0].titles.push('КОПИИ · НИИ · II · OpenAI · ai-check · ai.yaml · `ИИ`');
  assert.deepEqual(check(f).errors, []);
  f.shots[0].ui.at(-1).ru = 'Помощник AI';
  assert.match(check(f).errors.join(), /legacy · ru/);
  f.doc.project = {title:'Проект с ИИ'};
  f.doc.beats[0].headline = 'ИИ-агент';
  f.shots[0].titles.push('К ИИ‑узлу');
  f.captions = f.captions.replace('шаг','шаг ИИ');
  const result = check(f);
  for (const where of ['Название эпизода','b01 · заголовок','S01 · титр','Субтитры']) {
    assert.ok(result.errors.includes(where+' · ИИ → AI'));
  }
});

for (const form of ['ИИ','ИИ-агенту','ИИ‑узла','АI','AИ','ИI','аи','ai','Ai','эй-ай','Эй ай','И-и']) {
  test('AI spelling in the canonical line is independent of subtitle equality: '+form, () => {
    const f = sample();
    f.doc.beats[0].narration = 'Решение за ' + form + '.';
    f.captions = '1\n00:00:00,000 --> 00:00:02,000\n'+f.doc.beats[0].narration;
    f.shots = undefined;
    assert.match(check(f).errors.join(), /b01 · речь .*→ AI/);
  });
}

test('Gate 2 rejects the old abbreviation even after projections and technical review are refreshed', t => {
  const dir = prepared(t);
  const doc = get(dir,'beats.json');
  for (const [phrase,ok] of [['Проверка ИИ-узла',false],['Проверка AI-узла',true]]) {
    doc.beats[0].headline = phrase;
    put(dir,'beats.json',doc);
    episode(dir,'views');
    review(dir,'technical');
    episode(dir,'validate');
    episode(dir,'ready','brief');
    if (ok) episode(dir,'ready','script');
    else assert.match(deny(dir,'ready','script'),/b01 · заголовок · ИИ → AI/);
  }
});

test('identifiers, code, commands, protocols, filenames and original names survive', () => {
  const f = sample();
  f.shots[0].titles.push('Human Guided SDLC · Git · MCP · ACP · JSON · YAML · API · OpenSpec',
    'runId / FlowGraph / on_rework / node-2 / engineering-review@0.1 / input-checks-v1@0.1',
    'checks · report.md · flow.yaml · node.js · .hgsdlc/nodes/checks/attempt-1/report.md',
    'Waiting Gate · Succeeded · published', '`hgsdlc run`', 'npm run dev');
  assert.deepEqual(check(f).errors, []);
});

for (const name of ['Run', 'Skill', 'Subagents', 'AI Agent', 'AI Node', 'Human Input', 'Human Approval Gate',
  'Coding Agent', 'Context Management', 'Step Attempt', 'Challenger', 'Benchmarking', 'HG SDLC']) {
  test('English duplicate rejected in Russian narration: ' + name, () => {
    const f = sample();
    f.doc.beats[0].narration += ' (' + name + ').';
    assert.match(check(f).errors.join('\n'), /b01 · речь/);
  });
}

for (const [label, change, reason] of [
  ['mismatched pin', f => f.commit = '0'.repeat(40), /SHA/],
  ['wrong subtitle', f => f.captions = f.captions.replace('шаг', 'шаг (Step)'), /Субтитры/],
  ['wrong chapter', f => f.doc.beats[0].headline = 'Сравнение версий Flow', /заголовок/],
  ['wrong pairing', f => f.shots[0].titles[0] = 'Запуск (Flow)', /ожидается/],
  ['untranslated title', f => f.shots[0].titles.push('Учебный Run'), /Run → запуск/],
  ['secondary repeated', f => f.shots.push({ id: 'S02', titles: ['Сценарий (Workflow)'] }), /повтор/],
  ['wrong button', f => f.shots[0].ui[0].ru = 'Рабочий процесс', /S01 .*panelFlow/],
  ['wrong English locale', f => f.locales.en.gate.review.actionApprove = 'Rework', /Словарь .*actionApprove/],
  ['missing UI key', f => delete f.locales.ru.gate.submitInput, /нет ключа/],
  ['missing linked UI', f => f.shots[0].ui = [], /не указана подпись/],
  ['missing linked narration', f => f.shots[0].mentions[0].spoken = 'В запуске', /нет реплики/],
  ['missing linked title', f => f.shots[0].mentions[0].term = 'Run', /название Run/]
]) {
  test('diagnostic for ' + label, () => {
    const f = sample();
    change(f);
    const result = check(f);
    assert.equal(result.ok, false);
    assert.match(result.errors.join('\n'), reason);
  });
}

test('subtitle input supports plain SRT and VTT, rejects empty files', () => {
  assert.equal(captionText(captions), narration);
  assert.equal(captionText(captions.slice(8).replaceAll('.', ',').replace('согласования,', 'согласования.')), narration);
  assert.throws(() => captionText('WEBVTT\n\n'), /Пустые/);
});

test('rendered locale variables and duplicate shot IDs are checked', () => {
  const f = sample();
  f.locales.ru.flowEditor.version = 'версия {{value}}';
  f.locales.en.flowEditor.version = 'version {{value}}';
  f.shots[0].ui.push({ key:'flowEditor.version', ru:'версия 0.1', values:{ value:'0.1' } });
  assert.deepEqual(check(f).errors, []);
  f.shots[0].ui[1].values.value = '0.2';
  assert.match(check(f).errors.join('\n'), /версия 0.2/);
  f.shots.push(f.shots[0]);
  assert.throws(() => check(f), /S01/);
});
