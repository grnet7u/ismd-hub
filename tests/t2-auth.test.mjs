import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL']) delete process.env[k];
const require = createRequire(import.meta.url);
const handler = require('../api/auth.js');
const kv = require('../api/_kv.js');

let ip = 0;
async function call(body) {
  let code = 0, out = null;
  const res = { status(c) { code = c; return res; }, json(o) { out = o; return res; } };
  await handler({ method: 'POST', body, headers: { 'x-forwarded-for': '10.0.0.' + (ip++ % 250) }, socket: {} }, res);
  return { code, out };
}

test('auth: бүртгэл → нэвтрэх → me; нууц үг hash-лагдана', async () => {
  kv._reset();
  const r = await call({ action: 'register', email: 'A@Example.com', password: 'secret-123', name: 'Тест Оюутан', role: 'student', code: 'b23sm0199' });
  assert.equal(r.code, 200);
  assert.deepEqual(r.out.user, { id: r.out.user.id, email: 'a@example.com', name: 'Тест Оюутан', role: 'student', code: 'B23SM0199' });
  const stored = await kv.get('auth:u:' + r.out.user.id);
  assert.ok(stored.hash && stored.salt);
  assert.ok(!JSON.stringify(stored).includes('secret-123'));

  assert.equal((await call({ action: 'login', email: 'a@example.com', password: 'wrong-pass' })).code, 401);
  assert.equal((await call({ action: 'login', email: 'nobody@example.com', password: 'secret-123' })).code, 401);
  const l = await call({ action: 'login', email: ' a@example.com ', password: 'secret-123' });
  assert.equal(l.code, 200);
  const me = await call({ action: 'me', token: l.out.token });
  assert.equal(me.out.user.email, 'a@example.com');
  assert.equal((await call({ action: 'me', token: l.out.token.slice(0, -2) + 'xx' })).code, 401);
});

test('auth: давхар имэйл, буруу оролт, admin дүр хориглоно', async () => {
  kv._reset();
  const base = { action: 'register', email: 't@example.com', password: 'secret-123', name: 'Багш', role: 'teacher' };
  assert.equal((await call(base)).code, 200);
  assert.equal((await call(base)).code, 409);
  assert.equal((await call({ ...base, email: 'x@example.com', role: 'admin' })).code, 400);
  assert.equal((await call({ ...base, email: 'y@example.com', password: 'short' })).code, 400);
  assert.equal((await call({ ...base, email: 'bad' })).code, 400);
  assert.equal((await call({ ...base, email: 'z@example.com', role: 'student' })).code, 400); // оюутны кодгүй
  assert.equal((await call({ action: 'nope' })).code, 400);
});

test('teachers API: token-гүй (demo) ч жагсаалт, буруу token бол 401, token-той бол KV-ийн жагсаалт', async () => {
  kv._reset();
  const teachers = require('../api/teachers.js');
  const call2 = async (body) => { let code = 0, out = null; const res = { status(c) { code = c; return res; }, json(o) { out = o; return res; } }; await teachers({ method: 'POST', body }, res); return { code, out }; };
  assert.deepEqual((await call2({})).out, { teachers: [] });
  assert.equal((await call2({ token: 'u_abcdefgh.1.bad' })).code, 401);
  const r = await call({ action: 'register', email: 'k@example.com', password: 'secret-123', name: 'Тест', role: 'teacher' });
  assert.deepEqual((await call2({ token: r.out.token })).out, { teachers: [] });
  await kv.set('dir:teachers', [{ id: 'd1', name: 'Демо Багш' }]);
  assert.equal((await call2({ token: r.out.token })).out.teachers[0].name, 'Демо Багш');
  assert.equal((await call2({})).out.teachers[0].name, 'Демо Багш');
});
