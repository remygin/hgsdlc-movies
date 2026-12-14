import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assert, hashFile, localFile, readJson, root, writeJson } from './files.mjs';
import { deriveTimeline, hf, inputDigest } from './timeline.mjs';
import { renderDraft } from './draft.mjs';
import {beginAttempt,finishAttempt} from './attempts.mjs';
import { runQa } from './qa.mjs';

function requireGate(dir, gate) {
  execFileSync(process.execPath, [path.join(root, 'tools/episode/episode.mjs'), 'require', dir, gate], { stdio: 'inherit' });
  const decision = readJson(localFile(dir, 'production-state.json')).decisions.findLast(d => d.gate === gate);
  assert(decision?.decision === 'approve', 'Нет согласования ' + gate);
  return decision;
}
// Consumers accept only a set with a present, matching receipt. Write it last, under the decision lock.
function publish(dir, tmp, targetName, files) {
  const target = localFile(dir, targetName);
  fs.mkdirSync(target, { recursive: true });
  const receipt = files.at(-1);
  const destinations = files.map(name => localFile(target, name));
  const backup = fs.mkdtempSync(path.join(tmp, '.previous-'));
  const moved = [], installed = [];
  try {
    for (const name of [receipt, ...files.slice(0,-1)]) {
      const existing = localFile(target, name);
      if (fs.existsSync(existing)) {
        assert(fs.statSync(existing).isFile(), `Ожидался файл ${existing}`);
        fs.renameSync(existing, path.join(backup, name)); moved.push(name);
      }
    }
    for (const [i,name] of files.entries()) {
      fs.renameSync(path.join(tmp,name), destinations[i]); installed.push(name);
    }
  } catch (error) {
    for (const name of installed.reverse()) fs.renameSync(localFile(target, name), path.join(tmp, name));
    for (const name of moved.reverse()) fs.renameSync(path.join(backup, name), localFile(target, name));
    throw error;
  }
}
function commit(dir, callback) {
  const lock = localFile(dir, '.decision-lock');
  fs.mkdirSync(lock);
  try { return callback(); } finally { fs.rmdirSync(lock); }
}
function preview(dir, tmp, attempt) {
  const approval = requireGate(dir, 'visual');
  const inputs = inputDigest(dir);
  const timeline = deriveTimeline(dir);
  writeJson(path.join(tmp, 'timeline.json'), timeline);
  const composition = localFile(dir, 'composition');
  const diagnostics = JSON.parse(hf('check', composition, '--no-cache', '--json'));
  writeJson(path.join(tmp, 'hf-check.json'), diagnostics);
  assert(diagnostics.ok === true && !diagnostics.browserSkipped, 'HyperFrames check не завершился успешно');
  if (attempt) attempt.rendered=true;
  hf('render', composition, '--fps', String(timeline.fps), '--quality', 'looks', '-o', path.join(tmp, 'preview.mp4'));
  const report = runQa(dir, tmp, timeline, inputs);
  const errors = report.checks.filter(check => check.status === 'error');
  assert(!errors.length, errors.map(e => `${e.id}: ${e.detail}`).join('\n'));
  commit(dir, () => {
    assert(requireGate(dir, 'visual').id === approval.id && inputDigest(dir) === inputs, 'Источники или согласование изменились во время preview');
    publish(dir, tmp, 'previews', ['timeline.json', 'hf-check.json', 'contact.jpg', 'preview.mp4', 'qa.json']);
  });
  return path.join(dir,'previews','preview.mp4');
}
function final(dir, tmp) {
  return commit(dir, () => {
    const approval = requireGate(dir, 'preview');
    const qa = readJson(localFile(dir, 'previews/qa.json')); // requireGate verified its inputs and byte hashes.
    const approved = localFile(dir, 'previews/preview.mp4');
    const staged = path.join(tmp, 'final.mp4');
    fs.copyFileSync(approved, staged);
    const sha256 = hashFile(staged);
    assert(sha256 === qa.preview_sha256, 'Контрольная сумма копии расходится с preview');
    const reviewHash = hashFile(localFile(dir, 'previews/qa.json'));
    const release = { version: 1, method: 'copy-approved-preview', file: 'final.mp4', sha256, bytes: fs.statSync(staged).size,
      platform_commit: readJson(localFile(dir, 'platform-lock.json')).commit,
      preview: 'previews/preview.mp4', preview_sha256: qa.preview_sha256, qa_sha256: reviewHash,
      timeline_sha256: qa.timeline_sha256, input_sha256: qa.input_sha256, parameters: qa.parameters,
      approval: { id: approval.id, gate: approval.gate, decision: approval.decision, digest: approval.digest,
        by: approval.by, at: approval.at, comment: approval.comment } };
    writeJson(path.join(tmp, 'release.json'), release);
    assert(requireGate(dir, 'preview').digest === approval.digest, 'Gate 4 изменился при публикации');
    publish(dir, tmp, 'final', ['final.mp4', 'release.json']);
    return path.join(dir,'final','final.mp4');
  });
}
export function cut(stage, episode) {
  assert(['draft','preview','final'].includes(stage) && episode, 'cut draft|preview|final episodes/EP-...');
  const dir = fs.realpathSync(episode);
  const lock = localFile(dir, '.cut-lock');
  fs.mkdirSync(lock);
  try {
    const tmp = fs.mkdtempSync(path.join(dir, '.cut-'));
    let attempt, result;
    try {
      attempt=beginAttempt(dir,stage);
      result=stage==='draft' ? renderDraft(dir,tmp,commit,attempt)
        : stage==='preview' ? preview(dir,tmp,attempt) : final(dir,tmp);
    }
    catch (error) {
      if (attempt) finishAttempt(attempt,{failed:true});
      if (stage === 'preview') {
        const qa = path.join(tmp, 'qa.json');
        let diagnostics;
        if (error.stdout) { try { diagnostics = JSON.parse(error.stdout); } catch { /* Non-JSON CLI failure. */ } }
        writeJson(localFile(dir,'.last-cut-error.json'), { stage, error: error.message, qa: fs.existsSync(qa) ? readJson(qa) : undefined, diagnostics });
      }
      throw error;
    } finally { fs.rmSync(tmp, {recursive:true, force:true}); }
    if (attempt) finishAttempt(attempt,{reused:!!attempt.reused});
    return result;
  } finally { fs.rmdirSync(lock); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { console.log(cut(...process.argv.slice(2))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
