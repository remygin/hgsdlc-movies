import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('hyperframes/package.json')), 'bin/hyperframes.mjs');
const env = { ...process.env, DO_NOT_TRACK: '1', HYPERFRAMES_NO_TELEMETRY: '1',
  HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_AUTO_INSTALL: '1', HYPERFRAMES_NO_OPTIONAL_INSTALL: '1',
  HYPERFRAMES_SKIP_SKILLS: '1' };
const browser = chromium.executablePath();
if (!env.HYPERFRAMES_BROWSER_PATH && existsSync(browser)) env.HYPERFRAMES_BROWSER_PATH = browser;
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { env, stdio: 'inherit' });
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
