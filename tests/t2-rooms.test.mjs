import test from 'node:test';
import assert from 'node:assert/strict';
import { busyRooms, freeRooms, knownRooms } from '../js/logic.js';

const S = [
  { day: 0, s: 640, e: 810, code: 'AAA201', sec: '1', online: false, room: 'C1001' },
  { day: 0, s: 640, e: 690, code: 'BBB201', sec: '2', online: false, room: 'C202' },
  { day: 0, s: 700, e: 750, code: 'CCC201', sec: '3', online: false, room: 'C202' },
  { day: 0, s: 640, e: 690, code: 'DDD201', sec: '4', online: true, room: null },
  { day: 1, s: 640, e: 690, code: 'EEE201', sec: '5', online: false, room: 'C203' },
];

test('busyRooms: зөвхөн давхцсан, онлайн биш; давхрын тоогоор эрэмбэлэгдэнэ', () => {
  const r = busyRooms(S, { day: 0, from: 640, to: 690 });
  assert.deepEqual(r.map((x) => x.room), ['C202', 'C1001']);
  assert.deepEqual(r[0].meetings.map((o) => o.code), ['BBB201']);
});

test('busy + free = бүх мэдэгдэх өрөө (давхардалгүй)', () => {
  const q = { day: 0, from: 640, to: 750 };
  const busy = busyRooms(S, q).map((x) => x.room), free = freeRooms(S, q).map((x) => x.room);
  assert.equal(busy.length + free.length, knownRooms(S).length);
  assert.ok(busy.every((r) => !free.includes(r)));
});
