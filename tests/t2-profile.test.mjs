import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTeachers } from '../js/t4-logic.js';
delete globalThis.BroadcastChannel;
const { attendanceStatus } = await import('../js/pages/profile.js');

test('profile attendance only marks matching dated sessions', () => {
  const date = new Date(2026, 11, 7);
  const day = date.toDateString();
  const courses = [{ code: 'SWM231' }];
  const session = { code: 'SWM231', startedAt: +date, open: true, present: { s1: { at: +date } } };

  assert.equal(attendanceStatus('s1', session, courses, day), 'present');
  assert.equal(attendanceStatus('s2', session, courses, day), 'unknown');
  assert.equal(attendanceStatus('s2', { ...session, open: false }, courses, day), 'absent');
  assert.equal(attendanceStatus('s1', session, [], day), 'unknown');
  assert.equal(attendanceStatus('s1', session, courses, new Date(2026, 11, 8).toDateString()), 'unknown');
});

test('teacher directory normalization keeps photographs and course details', () => {
  const photo = 'data:image/jpeg;base64,AA==';
  const { teachers } = normalizeTeachers([
    { name: 'Teacher', photo, bio: 'Department profile', courses: [' SWM231 '] },
    { name: 'Unknown', photo: 'javascript:alert(1)' },
  ]);
  assert.equal(teachers[0].photo, photo);
  assert.equal(teachers[0].bio, 'Department profile');
  assert.deepEqual(teachers[0].courses, ['SWM231']);
  assert.equal(teachers[1].photo, '');
});
