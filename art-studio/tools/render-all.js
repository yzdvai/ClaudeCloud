// Renders every generator (or the ones named on the command line) to PNG files, reporting errors.
// usage: node tools/render-all.js [outDir] [w] [h] [ids...]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const out = process.argv[2] || '/tmp/aether-out';
  const W = +(process.argv[3] || 640), H = +(process.argv[4] || 360);
  const only = process.argv.slice(5);
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html'));
  await page.waitForTimeout(500);
  const ids = await page.evaluate(() => Aether.generators.map((g) => g.id));
  for (const id of ids) {
    if (only.length && !only.includes(id)) continue;
    for (const seed of (process.env.SEEDS || 'a1').split(',')) {
      const t0 = Date.now();
      const res = await page.evaluate(async ({ id, seed, W, H }) => {
        try {
          const g = Aether.byId(id);
          const cv = await Aether.render({ gen: g, seed, params: {}, fx: { grain: 0.15, vignette: 0.2 }, w: W, h: H });
          return { ok: true, url: cv.toDataURL('image/png') };
        } catch (e) { return { ok: false, err: String(e && e.stack || e) }; }
      }, { id, seed, W, H });
      const ms = Date.now() - t0;
      if (res.ok) { fs.writeFileSync(`${out}/${id}-${seed}.png`, Buffer.from(res.url.split(',')[1], 'base64')); console.log(`ok   ${id} ${seed} ${ms}ms`); }
      else console.log(`FAIL ${id} ${seed}: ${res.err.slice(0, 1500)}`);
    }
  }
  if (errors.length) console.log('Console errors:\n' + errors.join('\n').slice(0, 3000));
  await browser.close();
})();
