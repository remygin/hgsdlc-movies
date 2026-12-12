import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';

export const root = fileURLToPath(new URL('../..', import.meta.url));
export const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
export const writeJson = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
export function assert(condition, message) {
  if (!condition) throw Error(message);
}
export function localFile(dir, name) {
  assert(typeof name === 'string' && name.trim() && !path.isAbsolute(name) && !name.includes('\\'), 'Некорректный путь ' + name);
  let current = dir;
  for (const part of name.split('/')) {
    assert(part && part !== '..' && part !== '.', 'Путь вне эпизода ' + name);
    current = path.join(current, part);
    assert(!fs.lstatSync(current, {throwIfNoEntry:false})?.isSymbolicLink(), 'Символическая ссылка ' + name);
  }
  return current;
}
export function hashFile(file) {
  const hash = createHash('sha256');
  const buf = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(file, 'r');
  try {
    let n;
    while ((n = fs.readSync(fd, buf)) > 0) hash.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}
const ajv = new Ajv({allErrors:true});
const schemas = new Map();
// Schema names correspond to contracts/<name>.schema.json.
export function schemaCheck(name, data) {
  if (!schemas.has(name)) {
    assert(/^[a-z][a-z0-9-]*$/.test(name), 'Некорректное имя схемы');
    schemas.set(name, ajv.compile(readJson(path.join(root, 'contracts', name + '.schema.json'))));
  }
  const validate = schemas.get(name);
  if (!validate(data)) throw Error(name + ': ' + ajv.errorsText(validate.errors, {separator:'; '}));
  return data;
}

export function unique(ids, label) {
  assert(ids.every(id => typeof id === 'string' && id.trim()) && new Set(ids).size === ids.length, 'Пустой или повторный ID ' + label);
}
