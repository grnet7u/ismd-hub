import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CURRICULUM, GROUPS } from '../js/curriculum.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {} };
delete globalThis.BroadcastChannel; // an open channel would keep node alive
const { seed } = await import('../js/store.js');
const sched = JSON.parse(readFileSync(new URL('../data/sched.json', import.meta.url)));

test('curriculum: хувийн мэдээлэл/дүн байхгүй, бүтэц зөв', () => {
  const src = readFileSync(new URL('../js/curriculum.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /B22FA|Анарбаян|Тогтохдэмбэрэл|ҮГД/);
  assert.ok(CURRICULUM.length >= 70);
  for (const c of CURRICULUM) {
    assert.match(c.code, /^[A-Z]{3,4}\d{3}[A-Z]?$/);
    assert.ok(c.title && Number.isInteger(c.credits) && GROUPS[c.group], c.code);
    assert.deepEqual(Object.keys(c), ['code', 'title', 'credits', 'group', 'prereq']);
  }
});

test('seed: demo хичээлүүд ISMD хөтөлбөрийн (2.x/3.x) хичээл, нэртэй', () => {
  const prog = new Map(CURRICULUM.filter((c) => /^[23]\./.test(c.group)).map((c) => [c.code, c.title]));
  const { courses } = seed(sched);
  assert.equal(courses.length, 4);
  for (const c of courses) { assert.ok(prog.has(c.code), c.code); assert.equal(c.title, prog.get(c.code)); }
});

test('seed: хөтөлбөрийн хичээл хуваарьт байхгүй бол хуучин дүрмээр 4 хичээл', () => {
  const other = sched.filter((o) => !CURRICULUM.some((c) => c.code === o.code));
  const { courses } = seed(other);
  assert.equal(courses.length, 4);
  assert.ok(courses.every((c) => /^[A-Z]{3}[2-4]\d\d$/.test(c.code) && c.title === ''));
});
