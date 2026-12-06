// Screenshot the app UI: node tools/ui-shot.js out.png [width] [height] [hash] [waitMs] [colorScheme]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2], W = +(process.argv[3] || 1440), H = +(process.argv[4] || 900), hash = process.argv[5] || '', wait = +(process.argv[6] || 6000), scheme = process.argv[7] || 'dark';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, colorScheme: scheme });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await page.goto('file://' + path.resolve(__dirname, '../index.html') + (hash ? '#' + hash : ''));
  await page.waitForTimeout(wait);
  if (process.env.ACTION) await page.evaluate(process.env.ACTION), await page.waitForTimeout(+(process.env.ACTION_WAIT || 2500));
  await page.screenshot({ path: out, fullPage: !!process.env.FULL });
  console.log(errs.length ? errs.join('\n') : 'no console errors');
  await browser.close();
})();
