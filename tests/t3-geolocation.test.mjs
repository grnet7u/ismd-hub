import test from 'node:test';
import assert from 'node:assert/strict';
import { requestLocation } from '../js/geolocation.js';

test('QR location requests permission and explains blocked, insecure or unavailable locations', async () => {
  globalThis.isSecureContext = false;
  await assert.rejects(requestLocation(), /HTTPS/);

  globalThis.isSecureContext = true;
  globalThis.document = { featurePolicy: { allowsFeature: () => false } };
  await assert.rejects(requestLocation(), /эрх хаалттай/);

  globalThis.document = {};
  const geolocation = {};
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation } });
  geolocation.getCurrentPosition = (_accept, reject) => reject({ code: 1 });
  await assert.rejects(requestLocation(), /Зөвшөөрөл хаалттай/i);

  geolocation.getCurrentPosition = (_accept, reject) => reject({ code: 3 });
  await assert.rejects(requestLocation(), /хугацаа дууслаа/);

  geolocation.getCurrentPosition = (accept) => accept({ coords: { latitude: 47.9, longitude: 106.9, accuracy: 12 } });
  assert.deepEqual(await requestLocation(), { lat: 47.9, lng: 106.9, accuracy: 12 });
});
