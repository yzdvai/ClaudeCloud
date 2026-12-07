// Inline all scripts into one self-contained HTML file: node tools/build.js
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/<!--SCRIPTS-->[\s\S]*<!--\/SCRIPTS-->/, () => {
  const files = ['core', 'gen-space', 'gen-nature', 'gen-art', 'gen-abstract', 'gen-extra', 'gen-more', 'effects', 'describe', 'zip', 'app'];
  return files.map((f) => {
    const js = fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8');
    if (/<\/script/i.test(js)) throw new Error(f + '.js contains </script');
    return `<script>\n${js}\n</script>`;
  }).join('\n');
});
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'aether-studio.html');
fs.writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB');
