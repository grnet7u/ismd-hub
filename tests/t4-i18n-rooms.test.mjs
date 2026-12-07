import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, setLang, getLang, EN } from '../js/i18n.js';
import { unknownRoomMeetings, scheduleReport } from '../js/t4-logic.js';

test('t4 i18n: fallback нь Монгол, EN горимд орчуулга, байхгүй түлхүүр fallback', () => {
  assert.equal(getLang(), 'mn');
  assert.equal(t('nav.home', 'Нүүр'), 'Нүүр');
  assert.equal(setLang('en'), true);
  assert.equal(t('nav.home', 'Нүүр'), EN['nav.home']);
  assert.equal(t('no.such.key', 'Монгол текст'), 'Монгол текст');
  assert.equal(setLang('fr'), false);
  assert.equal(getLang(), 'en');
  setLang('mn');
  assert.equal(t('nav.home', 'Нүүр'), 'Нүүр');
});

const SCHED = [
  { day: 0, s: 460, e: 510, code: 'AAA101', sec: '1', online: false, room: null },
  { day: 0, s: 580, e: 630, code: 'BBB201', sec: '1', online: false, room: null },
  { day: 0, s: 460, e: 510, code: 'CCC301', sec: '1', online: true, room: null },
  { day: 1, s: 460, e: 510, code: 'DDD401', sec: '1', online: false, room: null },
  { day: 0, s: 460, e: 510, code: 'EEE101', sec: '1', online: false, room: 'C501' },
  { day: 0, s: 460, e: 510, code: 'EEE101', sec: '1', online: false, room: 'C501' },
];

test('t4 rooms: өрөө тодорхойгүй хичээлийг нуухгүй, зөв завсраар шүүнэ', () => {
  const r = unknownRoomMeetings(SCHED, { day: 0, from: 460, to: 520 });
  assert.deepEqual(r.map((o) => o.code), ['AAA101']); // online, өөр өдөр, өрөөтэй нь орохгүй
  assert.equal(unknownRoomMeetings(SCHED, { day: 0, from: 460, to: 700 }).length, 2);
  assert.equal(unknownRoomMeetings([], { day: 0, from: 0, to: 2000 }).length, 0);
});

test('t4 schedule: импортын тайлан тоолно', () => {
  assert.deepEqual(scheduleReport(SCHED), { total: 6, unknownRoom: 3, online: 1, duplicates: 1 });
  assert.deepEqual(scheduleReport([]), { total: 0, unknownRoom: 0, online: 0, duplicates: 0 });
});
