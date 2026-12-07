import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Minimal browser globals for store.js (no BroadcastChannel: it would keep node alive).
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
globalThis.window = { addEventListener() {} };
delete globalThis.BroadcastChannel;

const store = await import('../js/store.js');
const sched = JSON.parse(readFileSync(new URL('../data/sched.json', import.meta.url)));

const CONTRACT = ['init', 'get', 'update', 'subscribe', 'reset', 'notify', 'toggleDone', 'students', 'teachers', 'attStats',
  'audienceOf', 'canSee', 'addPost', 'toggleLike', 'chatsOf', 'messagesOf', 'unread', 'markRead', 'sendMessage',
  'startSession', 'rotateToken', 'recordPresent', 'removePresent', 'closeSession', 'clearSession', 'createTeams',
  'addTeamTask', 'toggleTeamTask', 'saveReport', 'approveReport'];

test('store: нийтийн интерфэйсийн бүх экспорт функц хэвээр', () => {
  const missing = CONTRACT.filter((n) => typeof store[n] !== 'function');
  assert.deepEqual(missing, []);
});

test('store: хуучин state (ext-гүй) → init нь ext={} нэмнэ, бусад өгөгдлийг хадгална', () => {
  const old = store.seed(sched); delete old.ext; old.marker = 'keep';
  mem.set('ismd.v1', JSON.stringify(old));
  store.init(sched);
  assert.deepEqual(store.get().ext, {});
  assert.equal(store.get().marker, 'keep');
  assert.deepEqual(JSON.parse(mem.get('ismd.v1')).ext, {});
});

test('store: sendMessage img параметрийг хадгална, гишүүдэд мэдэгдэнэ', () => {
  const chat = store.chatsOf('s1')[0];
  store.sendMessage('s1', chat.id, '', 'data:image/jpeg;base64,AA');
  const last = store.messagesOf(chat.id).at(-1);
  assert.equal(last.img, 'data:image/jpeg;base64,AA');
  assert.equal(last.uid, 's1');
  assert.ok(store.get().notifs.some((n) => n.uid === 't1' && n.text.includes('зураг')));
});

test('store: get() синхрон, subscribe өөрчлөлтийг мэдэгдэнэ', () => {
  let calls = 0;
  const off = store.subscribe(() => calls++);
  store.update((s) => { (s.ext.t2 ||= {}).ping = 1; });
  off();
  store.update(() => {});
  assert.equal(calls, 1);
  assert.equal(store.get().ext.t2.ping, 1);
});
