// Renders the REPFORM Desk icon (dark tile, lime R with a "desk" bar) to PNG using the pre-installed Chromium.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const R = 'M18 42V14h15c6.5 0 10.5 3.7 10.5 9.2 0 4.1-2.3 7.1-6 8.4L45 42h-8.2l-6.6-9.8H25.4V42H18Zm7.4-16h7c2.4 0 3.8-1.2 3.8-3.2s-1.4-3.2-3.8-3.2h-7V26Z';
const mark = (fg) => `<path d="${R}" fill="${fg}"/><rect x="14" y="47" width="36" height="5" rx="2.5" fill="${fg}"/>`;
const svg = (size, { pad = 0, bg = '#0B0D0C', fg = '#C4F84C', full = false } = {}) => {
  const inner = 64 - pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="${full ? 0 : 14}" fill="${bg}"/>
    <g transform="translate(${pad},${pad}) scale(${inner / 64})">${mark(fg)}</g></svg>`;
};
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#0B0D0C"/>${mark('#C4F84C')}</svg>`);
const out = [
  ['public/icon-192.png', 192, {}], ['public/icon-512.png', 512, {}],
  ['public/icon-maskable-512.png', 512, { full: true, pad: 10 }],
  ['public/apple-touch-icon.png', 180, { full: true, pad: 4 }],
  ['resources/icon.png', 1024, { full: true, pad: 4 }],
  ['resources/icon-foreground.png', 1024, { full: true, pad: 16 }],
  ['resources/icon-background.png', 1024, { full: true, bg: '#0B0D0C', fg: '#0B0D0C' }],
  ['resources/splash.png', 2732, { full: true, pad: 26, bg: '#080909' }],
  ['resources/splash-dark.png', 2732, { full: true, pad: 26, bg: '#080909' }],
];
mkdirSync('resources', { recursive: true });
const b = await chromium.launch();
const p = await b.newPage();
for (const [file, size, opt] of out) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg(size, opt)}</body></html>`);
  await p.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await b.close();
console.log('icons generated');
