import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, deny, episode, fillBrief, fillScript, fillVisual, get, put, review, root, write,legacyScript} from './helpers/episode.mjs';

function draft(t) {
  const dir = blank(t);
  fillBrief(dir);
  fillScript(dir);
  review(dir, 'technical');
  return dir;
}

test('UI evidence names the actual pinned product revision', t => {
  const dir = draft(t);
  const doc = get(dir, 'beats.json');
  doc.beats[0].academy.material = 'screenshot';
  doc.beats[0].academy.claims = ['ui'];
  put(dir, 'beats.json', doc);
  const sources = {claims:[{id:'ui', kind:'demo', statement:'Проверяемое наблюдение тестовой фикстуры.',
    evidence:[{source:'изолированная фикстура',locator:'контрольная область',revision:'другая версия'}]}]};
  put(dir, 'sources.json', sources);
  episode(dir, 'views');
  review(dir, 'technical');
  assert.match(deny(dir, 'ready', 'script'), /закреплённой версии/);
  sources.claims[0].evidence[0].platform_commit = get(dir, 'platform-lock.json').commit;
  put(dir, 'sources.json', sources);
  review(dir, 'technical');
  const result = get(dir, 'technical-review.json');
  for (const check of result.checks) check.status = 'pass';
  put(dir, 'technical-review.json', result);
  episode(dir, 'ready', 'draft');
});

test('public research cards transfer intact to a technical episode at the research pin', t => {
  const dir = draft(t);
  const manifest = get(root, 'knowledge/research/research-manifest.json');
  const claims = Object.keys(manifest.claim_registers).flatMap(file => get(root, file).claims);
  put(dir, 'sources.json', {claims});
  episode(dir, 'validate');

  const selected = ['C-ADMIN-LOGIN', 'T-LOGIN'].map(id => {
    const card = claims.find(claim => claim.id === id);
    assert.ok(card?.evidence.every(item => item.locator && item.method && item.platform_commit));
    assert.ok(card.conditions && card.limitations);
    return card;
  });
  put(dir, 'sources.json', {claims:selected});
  const doc = get(dir, 'beats.json');
  Object.assign(doc.beats[0].academy, {material:'screenshot', claims:selected.map(card => card.id)});
  put(dir, 'beats.json', doc);
  episode(dir, 'views');
  review(dir, 'technical');
  assert.match(deny(dir, 'ready', 'script'), /закреплённой версии/);

  put(dir, 'platform-lock.json', get(root, 'knowledge/research/platform-lock.json'));
  review(dir, 'technical');
  episode(dir, 'ready', 'draft');
  assert.deepEqual(get(dir, 'sources.json').claims, selected);
});

test('source versions retain legacy document revisions and reject ambiguous platform SHAs', t => {
  const dir = draft(t);
  const commit = get(dir, 'platform-lock.json').commit;
  const otherSha = 'b'.repeat(40);
  const source = {source:'Проверка контракта', locator:'Раздел A'};
  const claim = {id:'C1', statement:'Синтетическое утверждение.', kind:'confirmed'};
  const save = (versions, extra = {}) => put(dir, 'sources.json', {claims:[{
    ...claim, ...extra, evidence:versions.map(version => ({...source, ...version}))
  }]});
  save([{revision:commit}, {revision:'издание 2'}, {platform_commit:commit},
    {revision:commit, platform_commit:commit}, {revision:'doc:' + otherSha, platform_commit:commit}]);
  episode(dir, 'validate');
  save([{revision:commit}, {}]);
  assert.match(deny(dir, 'validate'), /revision|platform_commit/);
  save([{platform_commit:'short'}]);
  assert.match(deny(dir, 'validate'), /platform_commit/);
  save([{revision:otherSha, platform_commit:commit}]);
  assert.match(deny(dir, 'validate'), /Разные SHA платформы/);
  save([{platform_commit:otherSha}], {kind:'demo', platform_commit:commit});
  assert.match(deny(dir, 'validate'), /расходится с карточкой/);
});

test('technical scope is performed, a reason for na cannot waive it', t => {
  const dir = draft(t);
  const result = get(dir, 'technical-review.json');
  result.checks.find(c => c.area === 'scope').status = 'na';
  put(dir, 'technical-review.json', result);
  assert.match(deny(dir, 'ready', 'script'), /technical\/scope/);
});

test('nonblocking findings are reported without creating a human decision', t => {
  const dir = draft(t);
  const result = get(dir, 'technical-review.json');
  result.checks.find(c => c.area === 'scope').status = 'pass';
  result.findings.push({id:'W1',severity:'warning',status:'open',note:'Тестовая оговорка для редактора'});
  put(dir, 'technical-review.json', result);
  assert.match(episode(dir, 'ready', 'draft'), /WARNING technical\/W1/);
  assert.deepEqual(get(dir, 'production-state.json').decisions, []);
});

test('two style links to identical bytes do not demonstrate two alternatives', t => {
  const dir = draft(t);
  const result = get(dir, 'technical-review.json');
  result.checks.find(c => c.area === 'scope').status = 'pass';
  put(dir, 'technical-review.json', result);
  fillVisual(dir);
  for (const name of ['a','b']) write(dir, 'style-studies/' + name + '.html', '<p>Одинаковый образец</p>');
  assert.match(deny(dir, 'ready', 'visual'), /два различных/);
});

test('identical preview bytes from different production inputs need a new manual review', async t => {
  const { reviewed } = await import('../tools/episode/reviews.mjs');
  const dir = blank(t);
  write(dir, 'previews/preview.mp4', 'same bytes for both subjects of this receipt test');
  put(dir, 'previews/qa.json', {input_sha256:'a'.repeat(64)});
  review(dir, 'video');
  const result = get(dir, 'video-review.json');
  for (const check of result.checks) check.status = 'pass';
  put(dir, 'video-review.json', result);
  const verify = () => reviewed(dir, 'video', [], new Set(['media','content','visual']));
  verify();
  put(dir, 'previews/qa.json', {input_sha256:'b'.repeat(64)});
  assert.throws(verify, /Ручная проверка устарела/);
  assert.equal(episode(dir, 'review-target', 'video'), result.subject_sha256);
});

test('only recording steps named in the script invalidate the technical review and Gate 2', async t => {
  const { decision } = await import('./helpers/episode.mjs');
  const dir = draft(t);
  const doc = get(dir, 'beats.json');
  const b = doc.beats[0];
  b.academy.actions = ['choose'];
  b.academy.claims = ['ui'];
  put(dir, 'beats.json', doc);
  put(dir, 'sources.json', {claims:[{id:'ui',kind:'demo',statement:'Действие синтетического теста.',
    evidence:[{source:'fixture',locator:'choose',revision:get(dir,'platform-lock.json').commit}]}]});
  const plan = get(dir, 'recording-plan.json');
  plan.steps = [
    {id:'choose',action:'click',target:{role:'button',name:'Выбрать'}},
    {id:'prepare',action:'wait',target:{css:'.ready'}}
  ];
  put(dir, 'recording-plan.json', plan);
  episode(dir, 'views');
  review(dir, 'technical');
  const result = get(dir, 'technical-review.json');
  for (const check of result.checks) check.status = 'pass';
  put(dir, 'technical-review.json', result);
  decision(dir, 'brief');
  legacyScript(dir);
  const approved = episode(dir, 'review-target', 'technical');
  plan.steps[1].target.css = '.fixture-ready';
  put(dir, 'recording-plan.json', plan);
  assert.equal(episode(dir, 'review-target', 'technical'), approved);
  episode(dir, 'require', 'script');
  plan.steps[0].target.name = 'Открыть';
  put(dir, 'recording-plan.json', plan);
  assert.notEqual(episode(dir, 'review-target', 'technical'), approved);
  assert.match(deny(dir, 'ready', 'script'), /актуальная проверка technical/);
  assert.match(deny(dir, 'require', 'script'), /согласования script/);
});
