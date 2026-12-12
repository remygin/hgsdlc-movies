import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import Ajv from 'ajv';

const root = new URL('../', import.meta.url);
const read = name => JSON.parse(fs.readFileSync(new URL(name, root)));
const schema = new Ajv().compile(read('contracts/recording-plan.schema.json'));
const plan = read('recording/fixtures/platform.json');

test('local capture plans match the recording contract', () => {
  for (const name of ['recording/fixtures/fixture.json', 'recording/fixtures/platform.json', 'templates/episode/recording-plan.json']) {
    assert.equal(schema(read(name)), true, JSON.stringify(schema.errors));
  }
});

for (const [label, change] of [
  ['missing fixture', p => delete p.fixture],
  ['unversioned fixture', p => {p.fixture.version = 0;}],
  ['external URL', p => {p.path = 'https://example.org/';}],
  ['network path', p => {p.path = '//example.org/';}],
  ['ambiguous selector', p => {p.initial = {css:'body',text:'sample'};}],
  ['missing input value', p => {p.steps[0].action = 'fill';}],
  ['unexpected action', p => {p.steps[0].action = 'delete';}]
]) test('recording plan rejects ' + label, () => {
  const sample = structuredClone(plan);
  change(sample);
  assert.equal(schema(sample), false);
});

test('pin management and fixture ownership regressions', () => {
  const result = spawnSync('python3',['-B','tests/platform_cases.py','-v'],{cwd:root,encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr + result.stdout);
});
