// Бүх JS файлын синтакс шалгана (суулгалт шаардахгүй).  npm run check
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { spawnSync } from 'node:child_process';

const skip = new Set(['node_modules', '.git', '.vscode']);
let bad = 0, n = 0;
function walk(dir) {
  for (const f of readdirSync(dir)) {
    if (skip.has(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!['.js', '.mjs'].includes(extname(p))) continue;
    n++;
    const src = readFileSync(p, 'utf8');
    const isModule = /^\s*(import|export)\s/m.test(src);
    const r = spawnSync(process.execPath, isModule ? ['--input-type=module', '--check'] : ['--check', p], { input: isModule ? src : undefined, encoding: 'utf8' });
    if (r.status !== 0) { bad++; console.error('✗', p, '\n', r.stderr.split('\n').slice(0, 4).join('\n')); }
  }
}
walk(process.cwd());
console.log(bad ? `${bad}/${n} файлд алдаа` : `✓ ${n} JS файл зөв`);
process.exit(bad ? 1 : 0);
