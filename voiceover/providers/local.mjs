import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function acquire({text, tempDir}) {
  if (process.platform !== 'darwin') throw Error('Адаптер say требует macOS. Можно импортировать локальный аудиофайл.');
  const input = path.join(tempDir,'line.txt');
  const output = path.join(tempDir,'speech.aiff');
  await fs.writeFile(input,text);
  execFileSync('/usr/bin/say',['-v',process.env.ACADEMY_LOCAL_VOICE || 'Milena','-f',input,'-o',output]);
  return output;
}
