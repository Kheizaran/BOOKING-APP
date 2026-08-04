// The links in the owner's alert email have to point somewhere real, even
// when PUBLIC_BASE_URL has been filled in wrongly.

import test from 'node:test';
import assert from 'node:assert/strict';

const REQUEST = { headers: { 'x-forwarded-host': 'booking-app-seven-gold.vercel.app' } };

/** Reloads lib/links.js so it reads the environment variable afresh. */
async function baseUrlWith(value) {
  if (value === undefined) delete process.env.PUBLIC_BASE_URL;
  else process.env.PUBLIC_BASE_URL = value;

  // A changing query string defeats the module cache.
  const module = await import(`../lib/links.js?v=${encodeURIComponent(String(value))}`);
  return module.baseUrl(REQUEST);
}

test('a proper address is used as given', async () => {
  assert.equal(
    await baseUrlWith('https://booking-app-seven-gold.vercel.app'),
    'https://booking-app-seven-gold.vercel.app'
  );
});

test('a trailing slash is trimmed', async () => {
  assert.equal(
    await baseUrlWith('https://booking-app-seven-gold.vercel.app/'),
    'https://booking-app-seven-gold.vercel.app'
  );
});

test('a typo with no https:// is ignored, not used', async () => {
  assert.equal(
    await baseUrlWith('kheizaran.bookingapp'),
    'https://booking-app-seven-gold.vercel.app'
  );
});

test('an empty setting falls back to the real address', async () => {
  assert.equal(await baseUrlWith(''), 'https://booking-app-seven-gold.vercel.app');
});

test('no setting at all still produces working links', async () => {
  assert.equal(await baseUrlWith(undefined), 'https://booking-app-seven-gold.vercel.app');
});
