import test from 'node:test';
import assert from 'node:assert/strict';
import { pastelOf, PASTELS, monthGrid, deadlines, dailyCounts, sparkPath } from '../js/ext/t2-dash.js';

test('pastelOf: тогтмол, зөвшөөрөгдсөн өнгө', () => {
  assert.equal(pastelOf('MKT221'), pastelOf('MKT221'));
  assert.ok(PASTELS.includes(pastelOf('')));
});

test('monthGrid: 2026-12 Даваагаар эхэлж, 7-ийн үржвэр, бүх өдөр орсон', () => {
  const g = monthGrid(2026, 11);
  assert.equal(g.length % 7, 0);
  assert.equal(g[0].date.getDay(), 1);
  assert.equal(g.filter((c) => c.cur).length, 31);
});

test('deadlines: grade алгасна, Moodle нэгтгэнэ, done тэмдэглэнэ, эрэмбэлнэ', () => {
  const tasks = [
    { id: 'a', code: 'X', title: 'late', due: '2026-12-10T10:00', source: 'Teams' },
    { id: 'g', code: 'X', title: 'grade', type: 'grade', due: '2026-12-01T10:00' },
    { id: 'b', code: 'Y', title: 'early', due: '2026-12-08T10:00' },
  ];
  const list = deadlines(tasks, { b: true }, [{ uid: 'm1', title: 'quiz', start: '2026-12-09T23:59', course: 'Z' }, { uid: 'bad', title: 'x' }]);
  assert.deepEqual(list.map((x) => x.id), ['b', 'm1', 'a']);
  assert.equal(list[0].done, true);
  assert.equal(list[1].source, 'Moodle');
});

test('dailyCounts + sparkPath: дууссаныг тоолохгүй, хоосон үед шугам', () => {
  const from = new Date(2026, 11, 7);
  const list = [{ at: +new Date(2026, 11, 8, 9), done: false }, { at: +new Date(2026, 11, 8, 12), done: true }];
  assert.deepEqual(dailyCounts(list, from, 3), [0, 1, 0]);
  assert.equal(sparkPath([]), 'M0 35 L300 35');
  assert.match(sparkPath([0, 2, 1]), /^M0 \d+ L150 \d+ L300 \d+$/);
});

import { layoutLanes } from '../js/ext/t2-dash.js';
test('layoutLanes: давхцсаныг зэрэгцүүлнэ, давхцаагүйг бүтэн өргөнөөр', () => {
  const r = layoutLanes([{ s: 860, e: 1030, k: 'a' }, { s: 860, e: 1030, k: 'b' }, { s: 900, e: 950, k: 'c' }, { s: 1100, e: 1150, k: 'd' }]);
  const by = Object.fromEntries(r.map((x) => [x.ev.k, x]));
  assert.deepEqual([by.a.lane, by.b.lane, by.c.lane], [0, 1, 2]);
  assert.equal(by.a.lanes, 3);
  assert.deepEqual([by.d.lane, by.d.lanes], [0, 1]);
});
