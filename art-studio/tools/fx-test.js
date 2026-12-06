const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const out = process.argv[2];
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('file:///home/user/claudecloud/art-studio/index.html');
  await page.waitForTimeout(800);
  const combos = [['alpine', 'oil'], ['nebula', 'pixel'], ['fractal', 'halftone'], ['synthwave', 'poster'], ['marble', 'mosaic'], ['layers', 'sketch'], ['planet', 'oil'], ['ocean', 'sketch']];
  for (const [id, effect] of combos) {
    const t0 = Date.now();
    const url = await page.evaluate(async ({ id, effect }) => {
      const cv = await Aether.render({ gen: Aether.byId(id), seed: 'a1', params: {}, fx: { effect, effectAmt: 0.5, grain: 0.1 }, w: 960, h: 540 });
      return cv.toDataURL('image/png');
    }, { id, effect });
    fs.writeFileSync(`${out}/${id}-${effect}.png`, Buffer.from(url.split(',')[1], 'base64'));
    console.log(id, effect, Date.now() - t0, 'ms');
  }
  console.log('errors', errs);
  await browser.close();
})();
