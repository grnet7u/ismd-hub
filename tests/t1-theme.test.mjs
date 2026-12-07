import assert from 'node:assert/strict';
import test from 'node:test';

test('theme follows the system until overridden and handles invalid or inaccessible storage', async () => {
  const media = Object.assign(new EventTarget(), { matches: true });
  const stored = new Map([['ismd.theme', 'invalid']]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => stored.get(key), setItem: (key, value) => stored.set(key, value) },
  });
  globalThis.window = Object.assign(new EventTarget(), { matchMedia: () => media });
  globalThis.document = { documentElement: { dataset: {} } };
  const { getTheme, isDark, setTheme } = await import('../js/theme.js');
  const rendered = () => document.documentElement.dataset.theme;

  assert.equal(getTheme(), 'system');
  assert.equal(rendered(), 'dark');
  setTheme('light');
  assert.equal(rendered(), 'light');
  assert.equal(stored.get('ismd.theme'), 'light');
  media.dispatchEvent(new Event('change'));
  assert.equal(isDark(), false);

  const storage = Object.assign(new Event('storage'), { key: 'ismd.theme', newValue: 'system' });
  window.dispatchEvent(storage);
  assert.equal(rendered(), 'dark');
  media.matches = false;
  media.dispatchEvent(new Event('change'));
  assert.equal(rendered(), 'light');

  localStorage.setItem = () => { throw new Error('Storage disabled'); };
  setTheme('dark');
  assert.equal(rendered(), 'dark');
});
