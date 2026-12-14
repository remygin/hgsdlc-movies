import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {temp} from './helpers/episode.mjs';
import {writeReviewPage} from '../tools/episode/study-page/review.mjs';

function fixture(t) {
  const dir = temp(t);
  const bytes = 'test bytes only';
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const video = 'review-media/' + sha256 + '.mp4';
  fs.mkdirSync(path.join(dir, 'review-media'));
  fs.writeFileSync(path.join(dir, video), bytes);
  const model = {
    title:'Проверка', stage:'draft', gate:'script', duration:10, revision:'e'.repeat(64), sha256, video,
    findings:[], limitations:[], removed:[], reviewer:'',
    scenes:[{id:'b1', start:0, end:10, chapter:'Начало', title:'Вводная', changed:false,
      narration:'</script><img src="https://invalid.example/"> $& {{css}}', visual:'Титр'}]
  };
  return {dir, model};
}

test('I03 · содержание сценария сериализуется без выполнения HTML или подстановок', t => {
  const {dir, model} = fixture(t);
  const html = fs.readFileSync(writeReviewPage(dir, model), 'utf8');
  assert.ok(html.startsWith('<!doctype html>\n<!-- academy-review-v1 -->'));
  assert.ok(!html.includes('</script><img'));
  const [, json] = html.match(/<script id="data" type="application\/json">(.*?)<\/script>/s);
  assert.deepEqual(JSON.parse(json), model);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /data:font\/woff2/);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['review-media','review.html']);
});

test('I03 · отклоняем чужой фильм, ссылку и подмену содержимого с сохранением прежней страницы', t => {
  const {dir, model} = fixture(t);
  const page = writeReviewPage(dir, model);
  const original = fs.readFileSync(page, 'utf8');
  for (const video of ['../film.mp4','draft/current/animatic.mp4','https://invalid.example/movie.mp4']) {
    assert.throws(() => writeReviewPage(dir, {...model, video}), /SHA-256/);
  }
  const media = path.join(dir, model.video);
  fs.writeFileSync(media, 'other bytes');
  assert.throws(() => writeReviewPage(dir, model), /SHA-256/);
  fs.renameSync(media, media+'.old');
  fs.symlinkSync(media+'.old', media);
  assert.throws(() => writeReviewPage(dir, model), /Символическая ссылка/);
  assert.equal(fs.readFileSync(page, 'utf8'), original);
});
