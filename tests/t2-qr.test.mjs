import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
const kv = require('../api/_kv.js');
const handler = require('../api/qr.js');

let ipN = 0;
async function call(body) {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  await handler({ method: 'POST', headers: { 'x-forwarded-for': `10.0.0.${++ipN % 250}` }, body }, res);
  return res;
}

const CLASS = { lat: 47.9185, lng: 106.9177 };
const NEAR = { lat: 47.919, lng: 106.918, accuracy: 20 };

async function openSession() {
  kv._reset();
  const c = await call({ action: 'create', course: 'ISMD101', radius: 150, ...CLASS });
  assert.equal(c.code, 200);
  const t = await call({ action: 'token', id: c.body.id, key: c.body.key });
  const s = await call({ action: 'start', id: c.body.id, t: t.body.token });
  assert.equal(s.code, 200);
  return { ...c.body, token: t.body.token, ticket: s.body.ticket };
}

test('/api/qr: буруу/хуучин токен татгалзана', async () => {
  const { id } = await openSession();
  assert.equal((await call({ action: 'start', id, t: 'nope' })).code, 410);
});

test('/api/qr: түлхүүргүй багшийн үйлдэл хориглоно', async () => {
  const { id } = await openSession();
  assert.equal((await call({ action: 'list', id, key: 'wrong' })).code, 403);
});

test('/api/qr: байршил — хол бол 403, ойр бол бүртгэнэ, байршилгүй бол 400', async () => {
  const { ticket } = await openSession();
  const base = { action: 'submit', ticket, code: 'b23sm 0101', name: 'Тест Оюутан', deviceId: 'devAAAAAAAA1' };
  assert.equal((await call(base)).code, 400);
  const far = await call({ ...base, lat: 47.93, lng: 106.93, accuracy: 10 });
  assert.equal(far.code, 403);
  const ok = await call({ ...base, ...NEAR });
  assert.equal(ok.code, 200);
  assert.equal(ok.body.already, false);
});

test('/api/qr: давхар бүртгэл болон нэг утаснаас 2 оюутан', async () => {
  const { id, key, ticket } = await openSession();
  const base = { action: 'submit', ticket, name: 'Тест', deviceId: 'devAAAAAAAA1', ...NEAR };
  assert.equal((await call({ ...base, code: 'B23SM0101' })).body.already, false);
  assert.equal((await call({ ...base, code: 'B23SM0101' })).body.already, true);
  assert.equal((await call({ ...base, code: 'B23SM0202' })).code, 409);
  const list = await call({ action: 'list', id, key });
  assert.deepEqual(list.body.records.map((r) => r.code), ['B23SM0101']);
});

test('/api/qr: хаасны дараа бүртгэхгүй, хуурамч тасалбар татгалзана', async () => {
  const { id, key, ticket, token } = await openSession();
  assert.equal((await call({ action: 'submit', ticket: `${id}.9999999999.fake`, code: 'B23SM0303', name: 'Тест', ...NEAR })).code, 410);
  await call({ action: 'close', id, key });
  assert.equal((await call({ action: 'start', id, t: token })).code, 410);
  assert.equal((await call({ action: 'submit', ticket, code: 'B23SM0303', name: 'Тест', ...NEAR })).code, 410);
});

test('/api/qr: байршил өгөөгүй ч noLocation-оор бүртгэгдэж, багшид "байршилгүй" гэж харагдана', async () => {
  const { id, key, ticket } = await openSession();
  const base = { action: 'submit', ticket, code: 'B24FA1369', name: 'Тест', deviceId: 'devNOLOC0001' };
  assert.equal((await call(base)).code, 400); // flag-гүй бол өмнөх шигээ татгалзана
  const r = await call({ ...base, noLocation: true });
  assert.equal(r.code, 200);
  assert.equal(r.body.unverified, true);
  const list = await call({ action: 'list', id, key });
  const rec = list.body.records.find((x) => x.code === 'B24FA1369');
  assert.equal(rec.source, 'qr-noloc');
  assert.equal(rec.unverified, true);
  assert.equal(rec.distance, null);
  // noLocation: "true" (string) гэх мэт хууран мэхлэлтийг хүлээж авахгүй
  const { ticket: t2 } = await openSession();
  assert.equal((await call({ ...base, ticket: t2, noLocation: 'true' })).code, 400);
});
