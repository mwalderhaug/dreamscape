import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'), svg = readFileSync('icons/icon.svg', 'utf8');
const b = await chromium.launch({ channel: 'chrome' });
for (const [n, px, pad] of [['icon-180', 180, 0], ['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 0.06]]) {
  const p = await b.newPage({ viewport: { width: px, height: px } }), k = px * (1 + 2 * 0), z = 1 - pad * 2;
  await p.setContent(`<style>*{margin:0}body{width:${px}px;height:${px}px;overflow:hidden;background:linear-gradient(#111739,#20295a)}svg{display:block;width:${k}px;height:${k}px}</style>${pad ? svg.replace('viewBox="0 0 512 512"', 'viewBox="0 0 512 512"') : svg}`);
  await p.screenshot({ path: `icons/${n}.png` }); await p.close();
}
await b.close();
