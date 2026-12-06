// Regression check: every style renders (two seeds, with and without an effect) and produces a non-blank picture.
// usage: node tools/check.js            exit code 1 on any failure
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(500);
  const res = await page.evaluate(async () => {
    const out = [];
    for (const g of Aether.generators) {
      for (const [seed, fx] of [['c1', {}], ['c2', { effect: 'pixel', effectAmt: 0.5, glow: 0.3, sat: 0.2 }]]) {
        try {
          const t0 = performance.now();
          const cv = await Aether.render({ gen: g, seed, params: {}, fx, w: 192, h: 108, time: seed === 'c2' && g.animated ? 2.5 : 0 });
          const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
          let m = 0, m2 = 0, n = 0;
          for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; m += l; m2 += l * l; n++; }
          const sd = Math.sqrt(m2 / n - (m / n) ** 2);
          out.push({ id: g.id, seed, ok: sd > 2, sd: +sd.toFixed(1), ms: Math.round(performance.now() - t0) });
        } catch (e) { out.push({ id: g.id, seed, ok: false, err: String(e).slice(0, 200) }); }
      }
    }
    return out;
  });
  const bad = res.filter((r) => !r.ok);
  console.log(`${res.length - bad.length}/${res.length} renders ok across ${new Set(res.map((r) => r.id)).size} styles`);
  for (const b of bad) console.log('FAIL', JSON.stringify(b));
  if (errors.length) console.log('console errors:', errors.slice(0, 10));
  await browser.close();
  process.exit(bad.length || errors.length ? 1 : 0);
})();
