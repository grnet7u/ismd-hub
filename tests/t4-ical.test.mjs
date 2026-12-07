import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseIcs, parseIcalDate, unfoldLines, mergeByUid, sortByDeadline, upcoming, safeUrl,
} from '../js/moodle-ical.js';

// Зохиомол демо өгөгдөл (бодит Moodle экспорт биш)
const SAMPLE = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Moodle Demo//EN',
  'BEGIN:VEVENT',
  'UID:1001@moodle.example.com',
  'SUMMARY:Лаб 5 хугацаа дуусна',
  'DESCRIPTION:Packet Tracer\\, VLAN тохиргоо\\nPDF-ээр илгээнэ',
  'DTSTART:20261210T150000Z',
  'CATEGORIES:ISA231',
  'URL:https://moodle.example.com/mod/assign/view.php?id=1',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:1002@moodle.example.com',
  'SUMMARY:Улирлын шалгалт — маш урт гарчиг бөгөөд энэ мөр ',
  ' хоёр мөрөнд хуваагдсан',
  'DTSTART;VALUE=DATE:20261208',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('t4 ical: VEVENT талбаруудыг зөв задлана (escape, folding, DATE)', () => {
  const { events, errors } = parseIcs(SAMPLE);
  assert.deepEqual(errors, []);
  assert.equal(events.length, 2);
  const [a, b] = events;
  assert.equal(a.uid, '1001@moodle.example.com');
  assert.equal(a.description, 'Packet Tracer, VLAN тохиргоо\nPDF-ээр илгээнэ');
  assert.equal(a.start, '2026-12-10T15:00:00.000Z');
  assert.equal(a.course, 'ISA231');
  assert.match(b.title, /хоёр мөрөнд хуваагдсан$/);
  assert.equal(b.start, '2026-12-08T15:59:00.000Z'); // 23:59 +08:00
});

test('t4 ical: хоосон, буруу, UID-гүй, огноо буруу файл дээр унахгүй', () => {
  assert.equal(parseIcs('').events.length, 0);
  assert.ok(parseIcs('').errors.length > 0);
  assert.ok(parseIcs(null).errors.length > 0);
  assert.ok(parseIcs('hello world').errors[0].includes('.ics'));
  const bad = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:no uid\nDTSTART:20261210T150000Z\nEND:VEVENT\n'
    + 'BEGIN:VEVENT\nUID:x1\nDTSTART:notadate\nEND:VEVENT\nEND:VCALENDAR';
  const r = parseIcs(bad);
  assert.equal(r.events.length, 0);
  assert.equal(r.errors.length, 2);
  assert.equal(parseIcalDate('2026-12-10'), null);
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.deepEqual(unfoldLines('A\r\n B'), ['AB']);
});

test('t4 ical: UID-аар нэгтгэж, deadline-аар эрэмбэлж, ойрын үйл явдлыг гаргана', () => {
  const { events } = parseIcs(SAMPLE);
  const first = mergeByUid({}, events);
  assert.equal(first.added, 2);
  const again = mergeByUid(first.byUid, [{ ...events[0], title: 'шинэчилсэн' }]);
  assert.equal(again.added, 0);
  assert.equal(again.updated, 1);
  assert.equal(Object.keys(again.byUid).length, 2);
  assert.equal(again.byUid['1001@moodle.example.com'].title, 'шинэчилсэн');

  const now = Date.parse('2026-12-07T06:00:00Z');
  const sorted = sortByDeadline(again.byUid, now);
  assert.deepEqual(sorted.map((e) => e.uid), ['1002@moodle.example.com', '1001@moodle.example.com']);
  assert.equal(upcoming(again.byUid, now, 2).length, 1); // зөвхөн 12/08
  assert.equal(upcoming(again.byUid, now, 7).length, 2);
  assert.equal(upcoming(again.byUid, Date.parse('2026-12-20T00:00:00Z'), 7).length, 0);
});
