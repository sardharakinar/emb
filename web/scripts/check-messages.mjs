import { readFileSync } from 'node:fs';

const locales = ['en', 'hi', 'gu'];

function paths(value, prefix = '') {
  if (Array.isArray(value)) return value.flatMap((item, i) => paths(item, `${prefix}[${i}]`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => paths(v, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

const sets = Object.fromEntries(locales.map((l) => [l, new Set(paths(JSON.parse(readFileSync(new URL(`../src/messages/${l}.json`, import.meta.url), 'utf8'))))]));
let failed = false;
for (const locale of locales.slice(1)) {
  const missing = [...sets.en].filter((k) => !sets[locale].has(k));
  const extra = [...sets[locale]].filter((k) => !sets.en.has(k));
  if (missing.length || extra.length) {
    failed = true;
    console.error(`${locale}: missing ${missing.length}, extra ${extra.length}`);
    for (const k of missing) console.error(`  - missing ${k}`);
    for (const k of extra) console.error(`  - extra ${k}`);
  }
}
if (failed) process.exit(1);
console.log(`Messages OK: ${sets.en.size} keys in ${locales.join(', ')}`);
