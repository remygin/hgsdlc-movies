import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {assert, hashFile, localFile, root} from '../files.mjs';

const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8');

function inter() {
  const fonts = path.join(root, 'node_modules/@fontsource/inter');
  const ranges = JSON.parse(fs.readFileSync(path.join(fonts, 'unicode.json'), 'utf8'));
  const rules = [];
  for (const subset of ['latin', 'cyrillic']) {
    for (const weight of [400, 600]) {
      const file = path.join(fonts, 'files', `inter-${subset}-${weight}-normal.woff2`);
      const data = fs.readFileSync(file, 'base64');
      rules.push(`@font-face{font-family:Inter;font-weight:${weight};unicode-range:${ranges[subset]};` +
        `src:url(data:font/woff2;base64,${data}) format("woff2")}`);
    }
  }
  return rules.join('\n') + '\n/*\n' + fs.readFileSync(path.join(fonts, 'LICENSE'), 'utf8') + '\n*/';
}

// The content-addressed film is kept out of the HTML. Never point at a mutable "current" file.
export function writeReviewPage(dir, model) {
  const {video, sha256} = model;
  assert(/^[a-f0-9]{64}$/.test(sha256) && video === 'review-media/' + sha256 + '.mp4',
    'Нужна локальная копия MP4 с именем по SHA-256');
  const media = localFile(dir, video);
  assert(fs.statSync(media).size > 0 && hashFile(media) === sha256, 'SHA-256 фильма не совпадает');
  const target = localFile(dir, 'review.html');
  const parts = {
    fonts: inter(),
    css: read('review.css') + '\n' + read('approval.css'),
    model: JSON.stringify(model).replaceAll('<', '\\u003c'),
    client: read('approval.js')
  };
  const page = read('approval.html').replace(/\{\{(\w+)\}\}/g, (_, key) => parts[key]);
  const tmp = localFile(dir, '.review-' + randomUUID() + '.tmp');
  try {
    fs.writeFileSync(tmp, page, {flag: 'wx', mode: 0o600});
    fs.renameSync(tmp, target);
  } finally {
    fs.rmSync(tmp, {force:true});
  }
  return target;
}
