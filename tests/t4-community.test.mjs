import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateImage, fitsStorage, canSeePost, isChatMember, normalizeTeachers, MAX_IMAGE_BYTES } from '../js/t4-logic.js';

const teams = [
  { id: 'tm1', members: [{ sid: 's1' }, { sid: 's2' }] },
  { id: 'tm2', members: [{ sid: 's3' }] },
];
const S1 = { id: 's1', role: 'student' };
const S3 = { id: 's3', role: 'student' };
const T1 = { id: 't1', role: 'teacher' };
const A1 = { id: 'a1', role: 'admin' };

test('t4 feed: оюутан өөр багийн нийтлэлийг харахгүй', () => {
  const p1 = { scope: 'team', target: 'tm1' };
  assert.equal(canSeePost(p1, S1, teams), true);
  assert.equal(canSeePost(p1, S3, teams), false);
  assert.equal(canSeePost(p1, T1, teams), true);
  assert.equal(canSeePost(p1, A1, teams), true);
  assert.equal(canSeePost({ scope: 'team', target: 'nope' }, S1, teams), false);
  assert.equal(canSeePost({ scope: 'all' }, S3, teams), true);
  assert.equal(canSeePost({ scope: 'weird' }, S1, teams), false);
  assert.equal(canSeePost(p1, undefined, teams), false);
});

test('t4 chat: гишүүн биш хүн чатыг харахгүй', () => {
  const ch = { id: 'ch1', members: ['s1', 's2', 't1'] };
  assert.equal(isChatMember(ch, 's1'), true);
  assert.equal(isChatMember(ch, 's3'), false);
  assert.equal(isChatMember(undefined, 's1'), false);
});

test('t4 chat: 2MB-аас том болон зураг биш файлыг тодорхой алдаатай татгалзана', () => {
  assert.equal(validateImage({ type: 'image/png', size: 500_000 }), null);
  assert.match(validateImage({ type: 'image/jpeg', size: MAX_IMAGE_BYTES + 1 }), /2MB/);
  assert.match(validateImage({ type: 'application/pdf', size: 10 }), /зураг/);
  assert.ok(validateImage(null));
});

test('t4 storage: дүүрэх үед хадгалахгүй гэж шийднэ (унахгүй)', () => {
  assert.equal(fitsStorage(1_000_000, 100_000), true);
  assert.equal(fitsStorage(4_450_000, 100_000), false);
  assert.equal(fitsStorage(0, 10, 5), false);
});

test('t4 teachers: private/teachers.json-ийг цэвэрлэнэ, буруу бол унахгүй', () => {
  const r = normalizeTeachers([
    { name: 'Д. Жишээ', email: 'a@example.com', interests: ['MIS', 5] },
    { name: '' },
    { name: 'Б. Хоёр', email: 'not-an-email', position: '<b>x</b>' },
  ]);
  assert.equal(r.teachers.length, 2);
  assert.equal(r.errors.length, 1);
  assert.deepEqual(r.teachers[0].interests, ['MIS']);
  assert.equal(r.teachers[1].email, '');
  assert.equal(r.teachers[1].id, 'pt3');
  assert.equal(normalizeTeachers({ teachers: [{ name: 'X' }] }).teachers.length, 1);
  assert.equal(normalizeTeachers('garbage').teachers.length, 0);
  assert.equal(normalizeTeachers(null).errors.length, 1);
});
