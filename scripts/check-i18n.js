const fs = require('fs');
const path = require('path');

const en = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/shared/locales/en.json'), 'utf8'));
const fa = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/shared/locales/fa.json'), 'utf8'));

function get(obj, key) {
  return key.split('.').reduce((o, i) => (o ? o[i] : undefined), obj);
}

const files = [];
function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.tsx') || p.endsWith('.ts')) files.push(p);
  }
}
walk(path.join(__dirname, '../src'));

const missingEn = new Set();
const missingFa = new Set();

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  const regex = /t\(['"]([a-zA-Z0-9_\.]+)['"]/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const k = match[1];
    if (!get(en, k)) missingEn.add(`${k} (${path.relative(path.join(__dirname, '..'), file)})`);
    if (!get(fa, k)) missingFa.add(`${k} (${path.relative(path.join(__dirname, '..'), file)})`);
  }
}

console.log('=== MISSING IN EN.JSON ===');
console.log(Array.from(missingEn));
console.log('\n=== MISSING IN FA.JSON ===');
console.log(Array.from(missingFa));
