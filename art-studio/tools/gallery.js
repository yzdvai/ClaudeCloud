// Render the README gallery: node tools/gallery.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SHOTS = [
  ['nebula', 'r8', {}, {}], ['planet', 'm4', { rings: 'yes' }, {}], ['blackhole', 'a1', {}, {}], ['moon', 'd4', {}, {}],
  ['milkyway', 'q7', { ground: 'tree' }, {}], ['alpine', 'a1', { floor: 'clouds' }, {}], ['aurora', 'q7', {}, {}], ['ocean', 's9', {}, {}],
  ['underwater', 't1', { look: 'Deep blue' }, { glow: 0.25 }], ['dunes', 'k2', {}, {}], ['ink', 'a1', {}, {}], ['blossom', 'a1', {}, {}],
  ['synthwave', 'b2', {}, { glow: 0.5 }], ['fractal', 'q7', {}, {}], ['flow', 'q7', {}, {}], ['city', 'g1', {}, { glow: 0.4 }],
  ['rain', 'c3', {}, {}], ['marble', 'c3', {}, {}], ['mandala', 'r8', {}, {}], ['alpine', 'b2', {}, { effect: 'oil', effectAmt: 0.5 }],
];
(async () => {
  const out = path.resolve(__dirname, '../gallery');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(500);
  for (const [id, seed, params, fx] of SHOTS) {
    const url = await page.evaluate(async ({ id, seed, params, fx }) => {
      const g = Aether.byId(id);
      const cv = await Aether.render({ gen: g, seed, params, fx: Object.assign({ grain: 0.12, vignette: 0.2 }, g.fx || {}, fx), w: 1280, h: 720 });
      return cv.toDataURL('image/jpeg', 0.86);
    }, { id, seed, params, fx });
    const name = `${id}${fx.effect ? '-' + fx.effect : ''}.jpg`;
    fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log(name);
  }
  await browser.close();
})();
