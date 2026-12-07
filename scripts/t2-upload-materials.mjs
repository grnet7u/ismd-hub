// Лекцийн материалыг Supabase руу хуулна (private bucket `materials` + course_materials хүснэгт).
//   node scripts/t2-upload-materials.mjs SWM231
// .env-ээс SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY уншина (зөвхөн локал, хэзээ ч commit хийхгүй).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

for (const line of existsSync('.env') ? readFileSync('.env', 'utf8').split(/\r?\n/) : []) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const URL_ = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) { console.error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY алга (.env)'); process.exit(1); }
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };

const course = (process.argv[2] || 'SWM231').toUpperCase();
const dir = join('private', 'materials', course);
const idx = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));

async function ok(r, what) { if (!r.ok) throw new Error(`${what}: ${r.status} ${(await r.text()).slice(0, 200)}`); return r; }

await ok(await fetch(`${URL_}/rest/v1/courses?on_conflict=code`, { method: 'POST', headers: { ...H, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' }, body: JSON.stringify([{ code: course, title: idx.title }]) }), 'courses');
await ok(await fetch(`${URL_}/rest/v1/course_materials?course_code=eq.${course}`, { method: 'DELETE', headers: H }), 'clear');
for (const l of idx.lectures) {
  const path = `${course}/${l.id}.pdf`;
  await ok(await fetch(`${URL_}/storage/v1/object/materials/${path}`, { method: 'POST', headers: { ...H, 'content-type': 'application/pdf', 'x-upsert': 'true' }, body: readFileSync(join(dir, `${l.id}.pdf`)) }), `upload ${path}`);
  await ok(await fetch(`${URL_}/rest/v1/course_materials`, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify([{ course_code: course, n: l.n, title: l.title, storage_path: path, pages: l.pages, text_content: l.text }]) }), `row ${l.n}`);
  console.log('✓', l.title);
}
console.log('Бүгд хуулагдлаа:', idx.lectures.length);
