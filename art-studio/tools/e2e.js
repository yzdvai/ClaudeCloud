// End-to-end: load the built single file, change style, new variation, download a PNG and check its size.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const file = process.argv[2] || path.resolve(__dirname, '../dist/aether-studio.html');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('file://' + file);
  await page.waitForTimeout(2500);
  await page.click('[data-cat="Art"]');
  await page.click('.card[data-id="bauhaus"]');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  await page.click('#qualities [data-v="hd"]');
  const hist = await page.$$eval('#history button', (b) => b.length);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#btnDownload')]);
  const p = await dl.path();
  const buf = fs.readFileSync(p);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  console.log('download:', dl.suggestedFilename(), w + 'x' + h, (buf.length / 1024).toFixed(0) + 'KB', 'history entries:', hist);
  // surprise me x5 and check for errors
  for (let i = 0; i < 5; i++) { await page.click('#btnSurprise'); await page.waitForTimeout(2500); }
  const shown = await page.evaluate(() => AetherApp.S.gen.id);
  console.log('after surprises, showing', shown, 'errors:', errs.length ? errs : 'none');
  await browser.close();
})();
