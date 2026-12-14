import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { hashReferencedActions } from './reviews.mjs';
import { assert as check, hashFile, localFile, readJson as json, schemaCheck, unique } from './files.mjs';

export const stages = {
  brief: ['brief.md', 'learning-objectives.md'],
  script: ['beats.json', 'research.md', 'sources.json', 'narrative-strategy.md', 'platform-lock.json', 'technical-review.md', 'technical-review.json'],
  visual: ['visual-direction.md', 'recording-plan.json', 'style-studies'],
  preview: ['assets.json', 'assets', 'recordings', 'audio', 'composition', 'previews', 'qa-report.md', 'video-review.json']
};

function snapshot(dir, gate, parent, draft = false) {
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
  const state = json(localFile(dir, 'production-state.json'));
  if (state.tutorial_controls) {
    if (gate==='brief') {
      hash.update(JSON.stringify(['tutorial',state.tutorial_controls,state.inherited_controls]));
      visit('tutorial/brief.json');
    }
    if (gate==='script') {
      for (const name of ['recording-plan.json','tutorial/replay.json','tutorial/rules.json','tutorial/speech-review.json']) visit(name);
      // Notes are about the rendered movie. They must not be inputs to its own render.
      if (draft) for (const suffix of ['review.json','audit.json','audits']) visit('tutorial/draft-'+suffix);
    }
    if (gate==='preview') for (const suffix of ['review.json','audit.json','audits']) visit('tutorial/preview-'+suffix);
  }
  if (gate === 'script') hashReferencedActions(hash, dir);
  if (draft) {
    hash.update('academy-animatic-v1');
    visit('draft/current');
  }
  return hash.digest('hex');
}
// Only an exact, pre-animatic approval is grandfathered. A new decision can never create one.
function scriptInfo(dir, parent, event) {
  const inputs = snapshot(dir, 'script', parent);
  const legacy = !json(localFile(dir,'production-state.json')).tutorial_controls &&
    event?.decision === 'approve' && event.digest === inputs;
  return {inputs, legacy};
}
export function scriptContext(dir) {
  const state = json(localFile(dir, 'production-state.json'));
  validateState(state);
  const last = gate => state.decisions.findLast(e => e.gate === gate);
  const parent = snapshot(dir, 'brief', 'academy-gates-v2') + ':' + (last('brief')?.id || '');
  return scriptInfo(dir, parent, last('script'));
}
export function gates(dir, state, forDecision = false) {
  validateState(state);
  // A v1 decision remains in the history. It cannot authorize hardened production.
  let parent = 'academy-gates-v2';
  let open = true;
  return Object.keys(stages).map(gate => {
    const event = state.decisions.findLast(e => e.gate === gate);
    const script = gate === 'script' ? scriptInfo(dir, parent, event) : null;
    const digest = script?.legacy ? script.inputs : snapshot(dir, gate, parent, !!script);
    // An optional viewing copy must not invalidate an existing production approval.
    // Once the author requests rework or rejects, the new receipt covers that exact copy.
    const replyDigest = script?.legacy ? snapshot(dir, gate, parent, true) : digest;
    const displayed = script?.legacy && fs.existsSync(localFile(dir, 'draft/current')) ? replyDigest : digest;
    let status = 'pending';
    if (event) status = !open || event.digest !== digest ? 'stale' : event.decision;
    open &&= status === 'approve';
    parent = digest + ':' + (event?.id || '');
    // Bind outstanding replies to one local episode and gate, without changing historical digests.
    const revision = createHash('sha256').update(JSON.stringify([dir, gate, displayed, event?.id ?? null])).digest('hex');
    return {gate, status, digest, revision, ...(forDecision ? {replyDigest} : {})};
  });
}
export function validateState(state) {
  schemaCheck('production-state', state);
  unique(state.decisions.map(e => e.id), 'decision');
  for (const e of state.decisions) check(Number.isFinite(Date.parse(e.at)), 'Некорректная дата решения');
}
