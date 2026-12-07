import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { parseIcs } from '../js/moodle-ical.js';
import { calendarItems, itemsOn, mondayOf } from '../js/t4-logic.js';
const require = createRequire(import.meta.url);
delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.SUPABASE_URL;
const kv = require('../api/_kv.js');
const moodle = require('../api/moodle.js');
const auth = require('../api/auth.js');

const run = async (h, body) => { const res = { code: 200, body: null }; res.status = (c) => { res.code = c; return res; }; res.json = (b) => { res.body = b; return res; }; await h({ method: 'POST', headers: { 'x-forwarded-for': '10.7.7.' + Math.floor(Math.random() * 200) }, body }, res); return res; };
let n = 0;
const user = async () => (await run(auth, { action: 'register', email: `m${++n}@example.com`, password: 'password123', name: 'Тест', role: 'student', code: 'B24FA' + String(1000 + n) })).body.token;

const ICS = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:a1@online.ufe.edu.mn', 'SUMMARY:Лаб 7 илгээх', 'DESCRIPTION:PDF\\, 2 хуудас\\nЗаавал', 'LOCATION:Moodle',
  'DTSTART:20261210T030000Z', 'DTEND:20261210T050000Z', 'CATEGORIES:ISA231', 'URL:https://online.ufe.edu.mn/mod/assign/view.php?id=9', 'LAST-MODIFIED:20261201T000000Z', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:a2@online.ufe.edu.mn', 'SUMMARY:Амралт', 'DTSTART;VALUE=DATE:20261212', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');

test('t4 ical: байршил, дуусах цаг, бүтэн өдөр, өөрчлөгдсөн огноо', () => {
  const { events } = parseIcs(ICS);
  assert.equal(events[0].location, 'Moodle');
  assert.equal(events[0].end, '2026-12-10T05:00:00.000Z');
  assert.equal(events[0].allDay, false);
  assert.equal(events[0].modified, '2026-12-01T00:00:00.000Z');
  assert.equal(events[0].description, 'PDF, 2 хуудас\nЗаавал');
  assert.equal(events[1].allDay, true);
  assert.equal(events[1].end, null);
});

test('api/moodle: нэвтрээгүй бол 401; хадгалах → унших → устгах; хэрэглэгч бүр зөвхөн өөрийнхөө', async () => {
  kv._reset();
  assert.equal((await run(moodle, { action: 'list' })).code, 401);
  assert.equal((await run(moodle, { action: 'list', token: 'u_abcdefgh.1.bad' })).code, 401);
  const a = await user(), b = await user();
  const { events } = parseIcs(ICS);
  const s = await run(moodle, { action: 'save', token: a, events });
  assert.equal(s.code, 200); assert.equal(s.body.count, 2);
  const la = await run(moodle, { action: 'list', token: a });
  assert.equal(la.body.events.length, 2);
  assert.equal(la.body.events[0].url, 'https://online.ufe.edu.mn/mod/assign/view.php?id=9');
  assert.equal((await run(moodle, { action: 'list', token: b })).body.events.length, 0);
  await run(moodle, { action: 'clear', token: a });
  assert.equal((await run(moodle, { action: 'list', token: a })).body.events.length, 0);
  assert.equal((await run(moodle, { action: 'nope', token: a })).code, 400);
});

test('api/moodle clean: буруу мөр, давхар UID, javascript: холбоос, хэт урт текстийг цэвэрлэнэ', () => {
  const out = moodle.clean([
    { uid: 'x', start: '2026-12-10T03:00:00Z', url: 'javascript:alert(1)', description: 'a'.repeat(9000) },
    { uid: 'x', start: '2026-12-11T03:00:00Z' },
    { uid: '', start: '2026-12-10T03:00:00Z' },
    { uid: 'y', start: 'not a date' },
    null, 'str',
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, '');
  assert.equal(out[0].description.length, 4000);
  assert.equal(moodle.clean('garbage').length, 0);
});

test('t4 хуанли: Moodle + даалгавар нэгтгэх, өдрөөр шүүх, долоо хоногийн Даваа', () => {
  const { events } = parseIcs(ICS);
  const items = calendarItems(events, [{ id: 't1', code: 'MGM331', title: 'Эссэ', at: Date.parse('2026-12-10T10:00:00Z'), source: 'Багш', done: true }, { id: 'dup', at: 1, source: 'Moodle' }]);
  assert.equal(items.length, 3);
  assert.equal(items[0].kind, 'moodle');
  assert.equal(items[0].ev.location, 'Moodle');
  assert.equal(items.find((i) => i.kind === 'task').done, true);
  const d10 = new Date(Date.parse('2026-12-10T03:00:00Z'));
  assert.equal(itemsOn(items, d10).length, 2);
  const mon = mondayOf(new Date(2026, 11, 13)); // Ням → тэр долоо хоногийн Даваа
  assert.equal(mon.getDay(), 1); assert.equal(mon.getDate(), 7);
  assert.equal(mondayOf(new Date(2026, 11, 7)).getDate(), 7);
  assert.equal(calendarItems([{ uid: 'z', start: 'bad' }], []).length, 0);
});
