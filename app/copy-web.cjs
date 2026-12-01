// Kopira igru (isti fajlovi kao na sajtu) u app/www, odakle je aplikacija pakuje.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'privacy.html', 'manifest.webmanifest', 'icons', 'css', 'js', 'vendor']) {
  fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
}
console.log('www spreman');
