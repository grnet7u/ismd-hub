import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
const kv = require('../api/_kv.js');
const handler = require('../api/qr.js');
const auth = require('../api/auth.js');

let ipN = 0;
async function call(body) {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  await handler({ method: 'POST', headers: { 'x-forwarded-for': `10.0.0.${++ipN % 250}` }, body }, res);
  return res;
}


let uN = 0;
/** Тест оюутан бүртгэж token буцаана (kv._reset()-ийн ДАРАА дуудна). */
async function stu(code, name = 'Тест Оюутан', role = 'student') {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  await auth({ method: 'POST', headers: { 'x-forwarded-for': `10.9.${++uN % 250}.1` }, body: { action: 'register', email: `s${uN}@example.com`, password: 'password123', name, role, code } }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  return res.body.token;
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
  const base = { action: 'submit', ticket, authToken: await stu('B23SM0101'), deviceId: 'devAAAAAAAA1' };
  assert.equal((await call(base)).code, 400);
  const far = await call({ ...base, lat: 47.93, lng: 106.93, accuracy: 10 });
  assert.equal(far.code, 403);
  const ok = await call({ ...base, ...NEAR });
  assert.equal(ok.code, 200);
  assert.equal(ok.body.already, false);
});

test('/api/qr: давхар бүртгэл болон нэг утаснаас 2 оюутан', async () => {
  const { id, key, ticket } = await openSession();
  const base = { action: 'submit', ticket, deviceId: 'devAAAAAAAA1', ...NEAR };
  const a = await stu('B23SM0101'), b = await stu('B23SM0202');
  assert.equal((await call({ ...base, authToken: a })).body.already, false);
  assert.equal((await call({ ...base, authToken: a })).body.already, true);
  assert.equal((await call({ ...base, authToken: b })).code, 409);
  const list = await call({ action: 'list', id, key });
  assert.deepEqual(list.body.records.map((r) => r.code), ['B23SM0101']);
});

test('/api/qr: хаасны дараа бүртгэхгүй, хуурамч тасалбар татгалзана', async () => {
  const { id, key, ticket, token } = await openSession();
  const tok = await stu('B23SM0303');
  assert.equal((await call({ action: 'submit', ticket: `${id}.9999999999.fake`, authToken: tok, ...NEAR })).code, 410);
  await call({ action: 'close', id, key });
  assert.equal((await call({ action: 'start', id, t: token })).code, 410);
  assert.equal((await call({ action: 'submit', ticket, authToken: tok, ...NEAR })).code, 410);
});

test('/api/qr: байршил өгөөгүй ч noLocation-оор бүртгэгдэж, багшид "байршилгүй" гэж харагдана', async () => {
  const { id, key, ticket } = await openSession();
  const base = { action: 'submit', ticket, authToken: await stu('B24FA1369'), deviceId: 'devNOLOC0001' };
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
  assert.equal((await call({ ...base, ticket: t2, authToken: await stu('B24FA1369'), noLocation: 'true' })).code, 400);
});

test('/api/qr: зөвхөн өөрийн профайлаар — нэвтрээгүй, багш, хуурамч token татгалзана; код/нэрийг профайлаас авна', async () => {
  const { id, key, ticket } = await openSession();
  const base = { action: 'submit', ticket, ...NEAR };
  assert.equal((await call({ ...base, code: 'B99XX0001', name: 'Хуурамч', deviceId: 'devPROFILE01' })).code, 401); // token-гүй
  assert.equal((await call({ ...base, authToken: 'u_abcdefgh.9999999999.fake', deviceId: 'devPROFILE01' })).code, 401);
  assert.equal((await call({ ...base, authToken: await stu('', 'Багш', 'teacher'), deviceId: 'devPROFILE01' })).code, 403);
  const me = await stu('B24FA1369', 'Г. Энхбаясгалан');
  // гараар өөр код/нэр илгээсэн ч профайлынхыг авна
  const r = await call({ ...base, authToken: me, code: 'B00HACK000', name: 'Өөр хүн', deviceId: 'devPROFILE01' });
  assert.equal(r.code, 200);
  assert.equal(r.body.code, 'B24FA1369');
  const list = (await call({ action: 'list', id, key })).body.records;
  assert.deepEqual(list.map((x) => [x.code, x.name]), [['B24FA1369', 'Г. Энхбаясгалан']]);
});

test('/api/qr: нэг профайл нэг сешнд нэг л удаа — өөр утаснаас ч давхар бүртгэхгүй', async () => {
  const { id, key, ticket } = await openSession();
  const me = await stu('B24FA1369');
  assert.equal((await call({ action: 'submit', ticket, authToken: me, deviceId: 'devPHONE0001', ...NEAR })).body.already, false);
  const again = await call({ action: 'submit', ticket, authToken: me, deviceId: 'devPHONE0002', ...NEAR });
  assert.equal(again.code, 200);
  assert.equal(again.body.already, true);
  assert.equal((await call({ action: 'list', id, key })).body.records.length, 1);
  // багш хасвал дахин бүртгүүлж болно
  await call({ action: 'remove', id, key, code: 'B24FA1369' });
  assert.equal((await call({ action: 'submit', ticket, authToken: me, deviceId: 'devPHONE0002', ...NEAR })).body.already, false);
});

test('/api/qr: компьютерээс 6 оронтой кодоор нэвтэрч, профайлаараа ирц өгнө', async () => {
  const { id, key } = await openSession();
  const t = await call({ action: 'token', id, key });
  assert.match(t.body.pin, /^\d{6}$/);
  const bad = String((Number(t.body.pin) + 1) % 1e6).padStart(6, '0');
  assert.equal((await call({ action: 'startCode', pin: bad })).code, 410);
  assert.equal((await call({ action: 'startCode', pin: '12' })).code, 400);
  const s = await call({ action: 'startCode', pin: t.body.pin.slice(0, 3) + ' ' + t.body.pin.slice(3) });
  assert.equal(s.code, 200);
  assert.equal(s.body.course, 'ISMD101');
  const me = await stu('B24FA1369');
  const r = await call({ action: 'submit', ticket: s.body.ticket, authToken: me, deviceId: 'devPC0000001', ...NEAR });
  assert.equal(r.code, 200);
  assert.equal(r.body.code, 'B24FA1369');
  // хаасан сешний код ажиллахгүй
  await call({ action: 'close', id, key });
  assert.equal((await call({ action: 'startCode', pin: t.body.pin })).code, 410);
});
