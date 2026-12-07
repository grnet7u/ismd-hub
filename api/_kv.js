/*
 * Жижиг key-value давхарга (npm сангүй).
 * - Vercel дээр: Storage → Upstash for Redis холбоход KV_REST_API_URL / KV_REST_API_TOKEN
 *   (эсвэл UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) автоматаар нэмэгдэнэ → өгөгдөл байнга хадгалагдана.
 * - Эсвэл Supabase: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (supabase/schema.sql-ийн kv_store хүснэгт). Түрүүлж шалгагдана.
 * - Тохиргоогүй үед: серверийн санах ой (локал `npm run dev`-д хангалттай; Vercel дээр instance солигдвол алдагдана).
 * Файлын нэр `_`-ээр эхэлсэн тул Vercel үүнийг API endpoint болгохгүй.
 */
const mem = globalThis.__ismdKv || (globalThis.__ismdKv = new Map());

function remote() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/* ---- Supabase (PostgREST) хувилбар: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (зөвхөн сервер талд) ---- */
function supa() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url: url.replace(/\/+$/, '') + '/rest/v1/kv_store', key } : null;
}
async function sb(method, query, body, prefer) {
  const s = supa();
  const res = await fetch(`${s.url}${query}`, {
    method,
    headers: { apikey: s.key, authorization: `Bearer ${s.key}`, 'content-type': 'application/json', ...(prefer ? { prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await res.text();
  if (!res.ok) throw new Error('Supabase KV: ' + res.status + ' ' + txt.slice(0, 160));
  return txt ? JSON.parse(txt) : null;
}
const enc = encodeURIComponent;
async function supaCmd([op, key, ...a]) {
  switch (op) {
    case 'GET': { const r = await sb('GET', `?k=eq.${enc(key)}&f=eq.&select=v`); return r[0]?.v ?? null; }
    case 'SET': await sb('POST', '?on_conflict=k,f', [{ k: key, f: '', v: String(a[0]) }], 'resolution=merge-duplicates'); return 'OK';
    case 'HSETNX': { const r = await sb('POST', '?on_conflict=k,f', [{ k: key, f: String(a[0]), v: String(a[1]) }], 'resolution=ignore-duplicates,return=representation'); return r.length ? 1 : 0; }
    case 'HSET': await sb('POST', '?on_conflict=k,f', [{ k: key, f: String(a[0]), v: String(a[1]) }], 'resolution=merge-duplicates'); return 1;
    case 'HDEL': await sb('DELETE', `?k=eq.${enc(key)}&f=eq.${enc(a[0])}`); return 1;
    case 'HGETALL': { const r = await sb('GET', `?k=eq.${enc(key)}&f=neq.&select=f,v`); return r.flatMap((x) => [x.f, x.v]); }
    default: throw new Error('KV op ' + op);
  }
}

async function cmd(...args) {
  if (supa()) return supaCmd(args);
  const r = remote();
  if (!r) return memCmd(args);
  const res = await fetch(r.url, {
    method: 'POST',
    headers: { authorization: `Bearer ${r.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(args.map(String)),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error('KV: ' + (j.error || res.status));
  return j.result;
}

function memCmd([op, key, ...a]) {
  const hash = () => { if (!mem.has(key)) mem.set(key, new Map()); return mem.get(key); };
  switch (op) {
    case 'GET': return mem.has(key) ? mem.get(key) : null;
    case 'SET': mem.set(key, String(a[0])); return 'OK';
    case 'HSETNX': { const h = hash(); if (h.has(a[0])) return 0; h.set(a[0], String(a[1])); return 1; }
    case 'HSET': hash().set(a[0], String(a[1])); return 1;
    case 'HDEL': return hash().delete(a[0]) ? 1 : 0;
    case 'HGETALL': return [...(mem.get(key) || new Map())].flat();
    case 'LPUSH': { const l = mem.get(key) || []; l.unshift(String(a[0])); mem.set(key, l); return l.length; }
    case 'LRANGE': return (mem.get(key) || []).slice(Number(a[0]), Number(a[1]) + 1);
    default: throw new Error('KV op ' + op);
  }
}

const pairs = (flat) => { const o = {}; for (let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1]; return o; };

module.exports = {
  persistent: () => !!(supa() || remote()),
  backend: () => (supa() ? 'supabase' : remote() ? 'upstash' : 'memory'),
  get: async (k) => { const v = await cmd('GET', k); return v ? JSON.parse(v) : null; },
  set: (k, v) => cmd('SET', k, JSON.stringify(v)),
  hsetnx: async (k, f, v) => Number(await cmd('HSETNX', k, f, JSON.stringify(v))) === 1,
  hset: (k, f, v) => cmd('HSET', k, f, JSON.stringify(v)),
  hdel: (k, f) => cmd('HDEL', k, f),
  hgetall: async (k) => { const o = pairs(await cmd('HGETALL', k)); for (const f in o) o[f] = JSON.parse(o[f]); return o; },
  lpush: (k, v) => cmd('LPUSH', k, v),
  lrange: (k, a, b) => cmd('LRANGE', k, a, b),
  _reset: () => mem.clear(),
};
