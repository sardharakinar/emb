import { readFileSync } from 'node:fs';

const scss = readFileSync(new URL('../src/styles/design-system/tokens/_colors.scss', import.meta.url), 'utf8');
const ts = readFileSync(new URL('../src/lib/brand.ts', import.meta.url), 'utf8');

const tokens = Object.fromEntries([...scss.matchAll(/'([a-z-]+)':\s*(#[0-9a-f]{3,8})/gi)].map(([, k, v]) => [k, v.toLowerCase()]));
const brand = [...ts.matchAll(/(\w+):\s*'(#[0-9a-f]{3,8})'/gi)].map(([, k, v]) => [k, v.toLowerCase()]);

const kebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const problems = brand.filter(([k, v]) => tokens[kebab(k)] !== v).map(([k, v]) => `${k}: brand.ts has ${v}, _colors.scss has ${tokens[kebab(k)] ?? 'nothing'}`);

if (problems.length) {
  console.error(`Brand colours are out of sync:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`brand.ts matches _colors.scss (${brand.length} colours)`);
