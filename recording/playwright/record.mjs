import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../..', import.meta.url));
const dir = process.argv[2];
try {
  if (!dir || process.argv.length !== 3) throw Error('record fixture|platform|episodes/EP-...');
  if (dir === 'fixture') {
    execFileSync(process.execPath,[path.join(root,'recording/playwright/session.mjs'),dir],{stdio:'inherit'});
  } else {
    execFileSync('python3',[path.join(root,'tools/platform/platform.py'),'capture',dir],{stdio:'inherit'});
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
