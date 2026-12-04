import { mkdir, cp, rm } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const publicFiles = [
  'index.html', 'voice-test.html', 'admin.html', 'kvkk.html',
  'tokyo-logo.webp', 'tokyo-hero.webp', 'assets', '.nojekyll', '_headers',
];

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
for (const path of publicFiles) {
  await cp(new URL('../' + path, import.meta.url), new URL(path, dist), { recursive: true });
}
console.log('Tokyo web assets ready');
