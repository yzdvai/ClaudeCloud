// Combine PNGs from a folder into one contact sheet: node tools/montage.js dir out.png [cols] [filter]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = process.argv[2], out = process.argv[3], cols = +(process.argv[4] || 3), filt = process.argv[5] || '';
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png') && f.includes(filt)).sort();
  const cells = files.map((f) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}"><figcaption>${f}</figcaption></figure>`).join('');
  const html = `<style>body{margin:0;background:#222;color:#ddd;font:13px sans-serif}.g{display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;padding:6px}figure{margin:0}img{width:100%;display:block}figcaption{padding:2px 0}</style><div class="g">${cells}</div>`;
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 800 } });
  await p.setContent(html); await p.screenshot({ path: out, fullPage: true }); await b.close();
  console.log(out, files.length);
})();
