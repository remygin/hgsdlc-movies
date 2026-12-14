import { createHash } from 'node:crypto';
import fs from 'node:fs';
import {enabled,ruleFiles} from './tutorial.mjs';
import { assert as check, hashFile, localFile, readJson as json, schemaCheck, unique } from './files.mjs';

const reviewAreas = {
  technical: ['sources', 'product-behavior', 'scope'],
  video: ['content', 'technical', 'narration', 'visual', 'media']
};
export function validateReview(review, kind) {
  schemaCheck('review', review);
  if (kind === 'video') check(Object.hasOwn(review, 'input_sha256'), 'Нет input_sha256 в video-review.json');
  unique(review.checks.map(item => item.area), kind + ' review area');
  unique(review.findings.map(item => item.id), kind + ' finding');
  for (const item of review.checks)
    check(reviewAreas[kind].includes(item.area), 'Неизвестная область проверки ' + kind + '/' + item.area);
}
// A referenced action is part of the script. Other recording decisions belong to Gate 3.
export function hashReferencedActions(hash, dir) {
  if (enabled(dir)) {
    const rules=localFile(dir,'tutorial/rules.json');
    if (fs.existsSync(rules)) for (const name of ruleFiles(json(rules))) {
      const file=localFile(dir,name);
      hash.update(JSON.stringify([name,fs.existsSync(file)?hashFile(file):null]));
    }
  }
  const beatsFile = localFile(dir, 'beats.json');
  if (!fs.existsSync(beatsFile)) return;
  const ids = new Set(json(beatsFile).beats.flatMap(b => b.academy.actions));
  if (!ids.size) return;
  const planFile = localFile(dir, 'recording-plan.json');
  const steps = fs.existsSync(planFile) ? json(planFile).steps : [];
  const selected = steps.filter(s => ids.has(s.id)).map(s => {
    const target = s.target || {};
    return [s.id, s.action, target.role, target.name, target.text, target.css, s.value];
  });
  // Order among referenced steps determines the demonstrated sequence.
  hash.update(JSON.stringify(['reviewed-ui-actions', selected]));
}
export function reviewTarget(dir, kind) {
  if (kind === 'video') return hashFile(localFile(dir, 'previews/preview.mp4'));
  check(kind === 'technical', 'review-target DIR technical|video');
  const hash = createHash('sha256');
  for (const name of ['beats.json', 'sources.json', 'research.md', 'platform-lock.json'])
    hash.update(JSON.stringify([name, hashFile(localFile(dir, name))]));
  if (enabled(dir))
    for (const name of ['tutorial/brief.json','recording-plan.json','tutorial/replay.json','tutorial/rules.json'])
      hash.update(JSON.stringify([name,hashFile(localFile(dir,name))]));
  hashReferencedActions(hash, dir);
  return hash.digest('hex');
}
export function reviewed(dir, kind, warnings, requiredPass) {
  const review = json(localFile(dir, kind + '-review.json'));
  validateReview(review, kind);
  check(review.reviewer.trim() && review.subject_sha256 === reviewTarget(dir, kind), 'Отсутствует актуальная проверка ' + kind);
  if (kind === 'video') {
    const qa = json(localFile(dir, 'previews/qa.json'));
    check(typeof review.input_sha256 === 'string' && review.input_sha256 === qa.input_sha256, 'Ручная проверка устарела относительно входных материалов видео');
  }
  for (const area of reviewAreas[kind]) {
    const item = review.checks.find(c => c.area === area);
    check(item && item.status !== 'fail', 'Отсутствует или не пройдена проверка ' + kind + '/' + area);
    if (requiredPass.has(area)) check(item.status === 'pass', 'Требуется выполненная проверка ' + kind + '/' + area);
  }
  for (const f of review.findings.filter(f => f.status === 'open')) {
    check(f.severity !== 'blocker', 'Открытый блокер ' + kind + '/' + f.id + ': ' + f.note);
    warnings.push('WARNING ' + kind + '/' + f.id + ': ' + f.note);
  }
}
