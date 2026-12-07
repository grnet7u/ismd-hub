import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const handler = require('../api/ai.js');

const mkRes = () => {
  const r = { code: 200, body: null };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

test('/api/ai: түлхүүргүй бол 503 (fallback идэвхжинэ)', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const res = mkRes();
  await handler({ method: 'POST', headers: {}, body: { prompt: 'hi' } }, res);
  assert.equal(res.code, 503);
});

test('/api/ai: буруу хүсэлтийг татгалзана', async () => {
  process.env.ANTHROPIC_API_KEY = 'test';
  let res = mkRes();
  await handler({ method: 'GET', headers: {}, body: {} }, res);
  assert.equal(res.code, 405);
  res = mkRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '1.1.1.1' }, body: { prompt: '' } }, res);
  assert.equal(res.code, 400);
  res = mkRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '1.1.1.2' }, body: { prompt: 'x'.repeat(13000) } }, res);
  assert.equal(res.code, 400);
});

test('/api/ai: Claude API-д зөв хүсэлт илгээж, текст буцаана', async () => {
  process.env.ANTHROPIC_API_KEY = 'test-key';
  const real = globalThis.fetch;
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, json: async () => ({ content: [{ type: 'text', text: 'Сайн' }, { type: 'text', text: 'байна' }] }) };
  };
  try {
    const res = mkRes();
    await handler({ method: 'POST', headers: { 'x-forwarded-for': '2.2.2.2' }, body: { prompt: 'Сайн уу', system: 'S', maxTokens: 99999 } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.text, 'Сайн\nбайна');
    assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
    assert.equal(seen.init.headers['x-api-key'], 'test-key');
    const b = JSON.parse(seen.init.body);
    assert.equal(b.max_tokens, 1500);
    assert.equal(b.messages[0].content, 'Сайн уу');
  } finally { globalThis.fetch = real; }
});
