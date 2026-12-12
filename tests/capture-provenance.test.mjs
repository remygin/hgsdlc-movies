import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { blank, fillScript, get, put, write } from './helpers/episode.mjs';
import { verifyCaptures } from '../tools/episode/captures.mjs';
import { hashFile } from '../tools/episode/files.mjs';

function syntheticTake(t) {
  const dir = blank(t);
  fillScript(dir);
  const doc = get(dir, 'beats.json');
  const pin = get(dir, 'platform-lock.json');
  const plan = get(dir, 'recording-plan.json');
  const beat = doc.beats[0];
  beat.academy.material = 'screen-recording';
  beat.academy.artifacts = ['take'];
  // This fixture tests the receipt linkage; decoding is covered by episode media QA.
  const source = 'recordings/renamed-take/capture.webm';
  fs.mkdirSync(path.join(dir, 'recordings/renamed-take'), {recursive:true});
  write(dir, source, 'synthetic data for digest');
  const receiptName = 'recordings/renamed-take/capture.json';
  const receipt = {
    ok:true, target:'platform', platform:{commit:pin.commit,version:pin.version},
    fixture:{verified:true,commit:pin.commit,fixture:plan.fixture},
    plan_sha256:hashFile(path.join(dir, 'recording-plan.json')), actions:[],
    files:{'capture.webm':hashFile(path.join(dir, source))}
  };
  put(dir, receiptName, receipt);
  const asset = {id:'take',role:'screen-recording',beat_id:beat.id,path:source};
  return {dir,doc,source,asset,receipt,receiptName,verify:() => verifyCaptures(dir,doc,[asset])};
}
for (const [label, change] of [
  ['failed take', f => f.receipt.ok = false],
  ['different product revision', f => f.receipt.platform.commit = 'b'.repeat(40)],
  ['different fixture version', f => f.receipt.fixture.fixture.version += 1],
  ['different recording plan', f => f.receipt.plan_sha256 = 'f'.repeat(64)],
  ['different media bytes', f => write(f.dir, f.source, 'another take')]
]) {
  test('owned screen captures reject ' + label, t => {
    const f = syntheticTake(t);
    assert.deepEqual(f.verify(), []);
    change(f);
    put(f.dir, f.receiptName, f.receipt);
    assert.throws(f.verify);
  });
}
test('renamed media carries a verifiable reference to its capture receipt', t => {
  const f = syntheticTake(t);
  f.asset.path = 'assets/renamed.webm';
  fs.renameSync(path.join(f.dir,f.source),path.join(f.dir,f.asset.path));
  assert.throws(f.verify);
  f.asset.capture = {kind:'academy', receipt:f.receiptName, member:'capture.webm'};
  assert.deepEqual(f.verify(), []);
});
test('explicit external footage produces a manual-review warning', t => {
  const f = syntheticTake(t);
  f.asset.capture = {kind:'external', evidence:'В тесте происхождение отмечено как внешнее'};
  assert.match(f.verify()[0], /Внешний материал/);
});
