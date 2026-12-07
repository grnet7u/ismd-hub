import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  studentYear, freeRooms, roomFloor, heuristicMapping, matchStudent, buildTeams,
  genToken, tokenValid, haversine, geoStatus, pickSection, fallbackReport, BOOKING_ROOMS,
} from '../js/logic.js';

const sched = JSON.parse(readFileSync(new URL('../data/sched.json', import.meta.url)));

test('оюутны кодоос курс тодорхойлох', () => {
  const now = new Date('2026-12-07');
  assert.equal(studentYear('B22FA1254', now), 5);
  assert.equal(studentYear('b23xx0001', now), 4);
  assert.equal(studentYear('B26AB0001', now), 1);
  assert.equal(studentYear('xyz', now), null);
});

test('өрөөний давхар', () => {
  assert.equal(roomFloor('C706'), 7);
  assert.equal(roomFloor('C1304'), 13);
  assert.equal(roomFloor('B304'), 3);
});

test('сул анги: хичээлтэй өрөө жагсаалтад орохгүй', () => {
  const s = [{ day: 0, s: 600, e: 690, code: 'X', sec: '1', room: 'C706', online: false }];
  const free = freeRooms(s, { day: 0, from: 640, to: 690 }).map((r) => r.room);
  assert.ok(!free.includes('C706'));
  assert.ok(free.includes('C701'));
  const other = freeRooms(s, { day: 1, from: 640, to: 690 }).map((r) => r.room);
  assert.ok(other.includes('C706'));
});

test('сул анги: дараагийн хичээл эхлэх цаг', () => {
  const s = [{ day: 0, s: 900, e: 960, code: 'X', sec: '1', room: 'C701', online: false }];
  const r = freeRooms(s, { day: 0, from: 600, to: 660 }).find((x) => x.room === 'C701');
  assert.equal(r.freeUntil, 900);
});

test('бодит хуваарь: 700+ мөр, өрөөнүүд ufe_booking-ийн жагсаалттай нийлнэ', () => {
  assert.ok(sched.length > 700);
  const free = freeRooms(sched, { day: 0, from: 780, to: 830 });
  assert.ok(free.length > 20);
  assert.ok(BOOKING_ROOMS.length === 7 + 8 * 3 + 8 + 6);
});

test('курсийн хамгийн олон хичээлтэй бүлгийг сонгоно', () => {
  const s = [{ code: 'A', sec: '1' }, { code: 'A', sec: '2' }, { code: 'A', sec: '2' }];
  assert.equal(pickSection(s, 'A'), '2');
});

test('Excel баганыг таних (heuristic)', () => {
  const m = heuristicMapping(['№', 'Оюутны овог нэр', 'Оюутны код', 'Баг', 'Төслийн сэдэв']);
  assert.deepEqual(m, { name: 1, code: 2, team: 3, topic: 4 });
});

test('оюутан тааруулах: код, нэр, давхцал', () => {
  const roster = [
    { id: 'a', name: 'Б. Тэмүүлэн', code: 'B23SM0142' },
    { id: 'b', name: 'Г. Номин', code: 'B23SM0143' },
    { id: 'c', name: 'Д. Номин', code: 'B23SM0144' },
  ];
  assert.deepEqual(matchStudent('', 'b23sm0142', roster), { status: 'ok', sid: 'a' });
  assert.equal(matchStudent('Тэмүүлэн Бат', '', roster).sid, 'a');
  assert.equal(matchStudent('Номин', '', roster).status, 'ambiguous');
  assert.equal(matchStudent('Хэн нэгэн', '', roster).status, 'none');
});

test('баг үүсгэх', () => {
  const roster = [{ id: 'a', name: 'Б. Тэмүүлэн', code: 'B1' }];
  const rows = [[1, 'Тэмүүлэн', 'B1', 'Баг 1', 'Сэдэв А'], [2, 'Тааруулагдаагүй', '', 'Баг 1', ''], [3, 'Хоосон баг', '', '', '']];
  const teams = buildTeams(rows, { name: 1, code: 2, team: 3, topic: 4 }, roster);
  assert.equal(teams.length, 1);
  assert.equal(teams[0].topic, 'Сэдэв А');
  assert.equal(teams[0].members.length, 2);
  assert.equal(teams[0].members[1].status, 'none');
});

test('QR токен ба байршил', () => {
  const t = genToken();
  assert.match(t, /^[A-Z2-9]{6}$/);
  const session = { open: true, token: t, prevToken: 'OLD123' };
  assert.ok(tokenValid(session, t.toLowerCase()));
  assert.ok(tokenValid(session, 'OLD123'));
  assert.ok(!tokenValid(session, 'NOPE00'));
  assert.ok(!tokenValid({ ...session, open: false }, t));
  const a = { lat: 47.9184, lng: 106.9177 };
  assert.ok(haversine(a, a) < 1);
  assert.equal(geoStatus(a, { lat: 47.9185, lng: 106.9178 }), 'ok');
  assert.equal(geoStatus(a, { lat: 47.95, lng: 106.95 }), 'far');
  assert.equal(geoStatus(null, a), 'unknown');
});

test('тайлангийн fallback бодит тоон дээр суурилна', () => {
  const t = fallbackReport({ name: 'Б. Тэмүүлэн', code: 'ENT221', present: 6, total: 10, scores: { activity: 4, team: 3, responsibility: 2 }, note: 'Бага хоцорсон' });
  assert.match(t, /60%/);
  assert.match(t, /6\/10/);
  assert.match(t, /Бага хоцорсон/);
});

import { pickSections } from '../js/logic.js';
test('курсийн бүлгүүд цагийн давхцалгүй', () => {
  const s = [
    { code: 'A', sec: '1', day: 0, s: 600, e: 700, room: 'C701' },
    { code: 'B', sec: '1', day: 0, s: 650, e: 750, room: 'C702' }, // A.1-тэй давхцана
    { code: 'B', sec: '2', day: 1, s: 650, e: 750, room: 'C702' },
  ];
  const r = pickSections(s, ['A', 'B']);
  assert.deepEqual(r, [{ code: 'A', sec: '1' }, { code: 'B', sec: '2' }]);
});
test('бодит хуваарьт өрөөний кодууд зөв хэлбэртэй', () => {
  for (const o of sched) if (o.room) assert.match(o.room, /^[A-Z]\d{3,4}[A-Z]?$/);
});
