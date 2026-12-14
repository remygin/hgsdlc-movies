import path from 'node:path';
import { assert, hashFile, localFile, readJson } from './files.mjs';
import {digest} from './tutorial.mjs';

const members = {
  'screen-recording': ['capture.webm'],
  screenshot: ['initial.png', 'final.png']
};

// The manifest can identify a take even after moving or renaming its media file.
export function verifyCaptures(dir, doc, assets) {
  const plan = readJson(localFile(dir, 'recording-plan.json'));
  const lock = readJson(localFile(dir, 'platform-lock.json'));
  const planHash = hashFile(localFile(dir, 'recording-plan.json'));
  const warnings = [];
  for (const beat of doc.beats) {
    const linked = assets.filter(a => a.beat_id === beat.id && beat.academy.artifacts.includes(a.id));
    if (Object.hasOwn(members, beat.academy.material))
      assert(linked.some(a => a.role === beat.academy.material), 'Нет материала с ролью ' + beat.academy.material + ': ' + beat.id);
    for (const asset of linked.filter(a => Object.hasOwn(members, a.role))) {
      const file = localFile(dir, asset.path);
      if (asset.capture?.kind === 'external') {
        assert(asset.capture.evidence?.trim(), 'Укажите свидетельство проверки внешнего материала ' + asset.id);
        warnings.push('Внешний материал ' + asset.id + ': ' + asset.capture.evidence);
        continue;
      }
      const member = asset.capture?.member || path.posix.basename(asset.path);
      const receiptName = asset.capture?.receipt || path.posix.join(path.posix.dirname(asset.path), 'capture.json');
      assert(members[asset.role].includes(member) && receiptName.startsWith('recordings/') && receiptName.endsWith('/capture.json'),
        'Нужна запись Academy или явное описание внешнего материала ' + asset.id);
      const capture = readJson(localFile(dir, receiptName));
      assert(capture.ok === true && capture.target === 'platform', 'Дубль не завершён: ' + asset.id);
      assert(lock.commit && capture.platform?.commit === lock.commit && capture.platform.version === lock.version,
        'Версия записи расходится с platform-lock.json: ' + asset.id);
      assert(capture.fixture?.verified === true && capture.fixture.commit === lock.commit &&
        capture.fixture.fixture?.id === plan.fixture.id && capture.fixture.fixture.version === plan.fixture.version,
        'Фикстура записи расходится с планом: ' + asset.id);
      assert(capture.plan_sha256 === planHash && Array.isArray(capture.actions) &&
        JSON.stringify(capture.actions) === JSON.stringify(plan.steps.map(step => step.id)),
        'Запись выполнена по другому или неполному плану: ' + asset.id);
      assert(capture.files?.[member] === hashFile(file), 'Файл расходится с контрольной суммой дубля: ' + asset.id);
      for (const step of plan.steps.filter(s=>s.expect))
        assert(capture.observations?.some(o=>o.id===step.id && o.sha256===digest(step.expect.equals)),
          'P01 Нет подтверждения состояния в производственном дубле '+step.id);
    }
  }
  return warnings;
}
