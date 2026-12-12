import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const assets = join(root, 'compositions/smoke/assets');
mkdirSync(assets, { recursive: true });
mkdirSync(join(root, 'output'), { recursive: true });
copyFileSync(require.resolve('gsap/dist/gsap.min.js'), join(assets, 'gsap.min.js'));
for (const weight of [400, 700]) {
  for (const subset of ['cyrillic', 'latin']) {
    const name = `inter-${subset}-${weight}-normal.woff2`;
    copyFileSync(require.resolve(`@fontsource/inter/files/${name}`), join(assets, name));
  }
}
copyFileSync(join(root, 'node_modules/@fontsource/inter/LICENSE'), join(assets, 'Inter-LICENSE.txt'));
copyFileSync(join(root, 'design-system/tokens/smoke.css'), join(assets, 'smoke.css'));
// A quiet reference tone at each node entrance makes audio/video sync observable.
const rate = 48000;
const pcm = Buffer.alloc(44 + 12 * rate * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(pcm.length - 8, 4); pcm.write('WAVEfmt ', 8);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(rate, 24); pcm.writeUInt32LE(rate * 2, 28); pcm.writeUInt16LE(2, 32);
pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(pcm.length - 44, 40);
for (const [index, start] of [3.8, 5.2, 6.6].entries()) {
  const length = Math.round(0.13 * rate);
  for (let i = 0; i < length; i++) {
    const envelope = Math.sin(Math.PI * i / length) ** 2;
    const sample = Math.sin(2 * Math.PI * (330 + 110 * index) * i / rate) * envelope * 3800;
    pcm.writeInt16LE(Math.round(sample), 44 + 2 * (Math.round(start * rate) + i));
  }
}
writeFileSync(join(assets, 'sync.wav'), pcm);
