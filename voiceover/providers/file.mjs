import fs from 'node:fs/promises';
import path from 'node:path';

export async function acquire({input}) {
  if (!input || !(await fs.stat(input)).isFile()) throw Error('Нужен локальный звуковой файл');
  return path.resolve(input);
}
