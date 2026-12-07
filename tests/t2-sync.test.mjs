import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
globalThis.window = { addEventListener() {} };
delete globalThis.BroadcastChannel;

const store = await import('../js/store.js');
const { startSync, signIn } = await import('../js/sync/supabase.js');
store.init(JSON.parse(readFileSync(new URL('../data/sched.json', import.meta.url))));

const ME = 'aaaaaaaa-0000-0000-0000-000000000001';
const T = 'bbbbbbbb-0000-0000-0000-000000000002';
const cfg = { supabaseUrl: 'https://x.supabase.co', supabaseAnonKey: 'k' };

function fakeClient({ signedIn = true } = {}) {
  const db = {
    profiles: [{ id: ME, full_name: 'Remote Student', role: 'student' }, { id: T, full_name: 'Remote Teacher', role: 'teacher' }],
    posts: [{ id: 'r1', author_id: T, scope: 'all', target: null, kind: 'notice', text: 'from DB', created_at: new Date().toISOString() }],
  };
  const upserts = [];
  let onInsert = null;
  const q = (table) => {
    const res = { data: db[table], error: null };
    const b = { select: () => b, eq: (k, v) => { res.data = res.data.filter((r) => r[k] === v); return b; }, order: () => b, limit: () => b,
      upsert: async (row) => { upserts.push(row); return { error: null }; }, then: (f, r) => Promise.resolve(res).then(f, r) };
    return b;
  };
  return {
    upserts, db, emit: (r) => onInsert({ new: r }),
    auth: { getSession: async () => ({ data: { session: signedIn ? { user: { id: ME } } : null } }) },
    from: q,
    channel: () => { const c = { on: (_e, _f, cb) => { onInsert = cb; return c; }, subscribe: () => c }; return c; },
    removeChannel() {},
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('sync: config байхгүй → null, store өөрчлөгдөхгүй', async () => {
  const before = JSON.stringify(store.get());
  assert.equal(await startSync({ cfg: null }), null);
  assert.equal(JSON.stringify(store.get()), before);
});

test('sync: нэвтрээгүй → signedIn:false, store өөрчлөгдөхгүй', async () => {
  const before = JSON.stringify(store.get());
  assert.deepEqual(await startSync({ cfg, sbClient: fakeClient({ signedIn: false }) }), { signedIn: false });
  assert.equal(JSON.stringify(store.get()), before);
});

test('signIn: ufe биш имэйл, config-гүй үед алдаа (сүлжээнд гарахгүй)', async () => {
  assert.match((await signIn('a@gmail.com', { cfg })).error, /ufe/);
  assert.match((await signIn('a@ufe.edu.mn', { cfg: null })).error, /demo/);
});

test('sync: DB-ийн нийтлэл + зохиогч store-д, шинэ local нийтлэл DB руу, seed DB руу явахгүй', async () => {
  const fc = fakeClient();
  const seedIds = store.get().posts.map((p) => p.id);
  const h = await startSync({ cfg, sbClient: fc });
  assert.equal(h.signedIn, true);
  const s = store.get();
  assert.equal(s.users[T].name, 'Remote Teacher');
  assert.ok(s.posts.some((p) => p.id === 'r1' && p.uid === T));

  store.addPost('s1', { scope: 'all', target: null, kind: 'post', text: 'hello' });
  store.addPost('s1', { scope: 'course', target: 'ISM301', kind: 'post', text: 'course only' });
  await tick();
  assert.equal(fc.upserts.length, 1);
  assert.equal(fc.upserts[0].author_id, ME);
  assert.equal(fc.upserts[0].text, 'hello');
  assert.ok(!fc.upserts.some((u) => seedIds.includes(u.id)));

  // Realtime: unknown author → profile fetched first, then post added; own echo ignored
  fc.db.profiles.push({ id: 'cccccccc-0000-0000-0000-000000000003', full_name: '', role: 'student' });
  fc.emit({ id: 'r2', author_id: 'cccccccc-0000-0000-0000-000000000003', scope: 'all', target: null, kind: 'post', text: 'live', created_at: new Date().toISOString() });
  fc.emit({ ...fc.upserts[0], created_at: new Date().toISOString() });
  await tick(); await tick();
  const s2 = store.get();
  assert.equal(s2.users['cccccccc-0000-0000-0000-000000000003'].name, 'Хэрэглэгч');
  assert.equal(s2.posts.filter((p) => p.id === 'r2').length, 1);
  assert.equal(s2.posts.filter((p) => p.id === fc.upserts[0].id).length, 1);
  h.stop();
});
