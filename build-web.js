const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const item of ['index.html', 'manifest.json', 'sw.js', 'css', 'js', 'icons']) {
  fs.cpSync(path.join(__dirname, item), path.join(out, item), { recursive: true });
}
console.log('FARM WORLD web files copied to www/');
