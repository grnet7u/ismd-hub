import test from 'node:test';
import assert from 'node:assert/strict';
import { pickConfig, config } from '../js/config.js';

const jwt = (role) => 'x.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.y';

test('config: байхгүй үед null (demo горим)', () => {
  assert.equal(config, null);
  assert.equal(pickConfig(undefined), null);
  assert.equal(pickConfig({ supabaseUrl: 'https://a.supabase.co' }), null);
  assert.equal(pickConfig({ supabaseUrl: 'http://a.supabase.co', supabaseAnonKey: 'k' }), null);
});

test('config: anon/publishable түлхүүр зөвшөөрнө', () => {
  assert.deepEqual(pickConfig({ supabaseUrl: 'https://a.supabase.co/', supabaseAnonKey: jwt('anon') }),
    { supabaseUrl: 'https://a.supabase.co', supabaseAnonKey: jwt('anon') });
  assert.ok(pickConfig({ supabaseUrl: 'https://a.supabase.co', supabaseAnonKey: 'sb_publishable_abc' }));
});

test('config: service_role / secret түлхүүр татгалзана', () => {
  const err = console.error; console.error = () => {};
  try {
    assert.equal(pickConfig({ supabaseUrl: 'https://a.supabase.co', supabaseAnonKey: jwt('service_role') }), null);
    assert.equal(pickConfig({ supabaseUrl: 'https://a.supabase.co', supabaseAnonKey: 'sb_secret_abc' }), null);
  } finally { console.error = err; }
});
