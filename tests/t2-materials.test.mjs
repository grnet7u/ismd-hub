import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { lectureNums } = require('../api/materials.js')._test;

test('/api/materials: асуултаас лекцийн дугаар таних', () => {
  assert.deepEqual(lectureNums('SWM231-ийн лекц 3-аас quiz бэлд'), [3]);
  assert.deepEqual(lectureNums('2-р лекц болон Лекц 4').sort(), [2, 4]);
  assert.deepEqual(lectureNums('lecture 7'), [7]);
  assert.deepEqual(lectureNums('шалгалтад бэлдье'), []);
});
