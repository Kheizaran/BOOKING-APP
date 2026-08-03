// Checks the scheduling rules really behave the way we described them.
// Run with: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import { config } from '../lib/config.js';
import { bookableStarts, slotKey, keyToStart, isValidStart } from '../lib/slots.js';

// A fixed "now" so the tests give the same answer every time.
// Sunday 2 August 2026, 09:00 Dubai time.
const NOW = DateTime.fromISO('2026-08-02T09:00', { zone: 'Asia/Dubai' }).toUTC();

const dubai = (iso) => DateTime.fromISO(iso, { zone: 'Asia/Dubai' });
const asDubaiStrings = (starts) =>
  starts.map((s) => s.setZone('Asia/Dubai').toFormat("yyyy-MM-dd'T'HH:mm"));

test('an empty evening offers 18:00, 18:30 and 19:00', () => {
  const free = asDubaiStrings(bookableStarts([], NOW))
    .filter((s) => s.startsWith('2026-08-03'));

  assert.deepEqual(free, ['2026-08-03T18:00', '2026-08-03T18:30', '2026-08-03T19:00']);
});

test('booking 18:00 clears the rest of that evening (buffer would overrun 20:00)', () => {
  const free = asDubaiStrings(bookableStarts([dubai('2026-08-03T18:00')], NOW))
    .filter((s) => s.startsWith('2026-08-03'));

  assert.deepEqual(free, []);
});

test('a booking on one evening does not affect the next', () => {
  const free = asDubaiStrings(bookableStarts([dubai('2026-08-03T18:00')], NOW))
    .filter((s) => s.startsWith('2026-08-04'));

  assert.equal(free.length, 3);
});

test('Saturday is closed', () => {
  const saturdays = asDubaiStrings(bookableStarts([], NOW))
    .filter((s) => dubai(s).weekday === 6);

  assert.deepEqual(saturdays, []);
});

test('nothing is offered inside the 12-hour notice window', () => {
  const cutoff = NOW.plus({ hours: config.minimumNoticeHours });
  const tooSoon = bookableStarts([], NOW).filter((s) => s < cutoff);

  assert.deepEqual(tooSoon, []);
  // 09:00 + 12h = 21:00 Sunday, so Sunday evening should already be gone.
  const sunday = asDubaiStrings(bookableStarts([], NOW)).filter((s) => s.startsWith('2026-08-02'));
  assert.deepEqual(sunday, []);
});

test('nothing is offered beyond the 30-day window', () => {
  const limit = NOW.plus({ days: config.bookingWindowDays });
  const tooFar = bookableStarts([], NOW).filter((s) => s > limit);

  assert.deepEqual(tooFar, []);
});

test('opening the window to 21:00 creates a real second slot', () => {
  const original = config.availability.monday;
  config.availability.monday = [['18:00', '21:00']];
  try {
    const free = asDubaiStrings(bookableStarts([dubai('2026-08-03T18:00')], NOW))
      .filter((s) => s.startsWith('2026-08-03'));

    // Start times sit on a 30-minute grid, so the first one clearing the
    // 15-minute buffer after a 19:00 finish is 19:30. 20:00 also fits,
    // ending exactly at 21:00.
    assert.deepEqual(free, ['2026-08-03T19:30', '2026-08-03T20:00']);
  } finally {
    config.availability.monday = original;
  }
});

test('storage keys survive a round trip', () => {
  const start = dubai('2026-08-03T18:30');
  const key = slotKey(start);
  assert.equal(key, 'slot:2026-08-03T18:30');
  assert.equal(keyToStart(key).toMillis(), start.toMillis());
});

test('a made-up time is rejected', () => {
  assert.equal(isValidStart(dubai('2026-08-03T18:07'), NOW), false); // off the grid
  assert.equal(isValidStart(dubai('2026-08-03T22:00'), NOW), false); // outside hours
  assert.equal(isValidStart(dubai('2026-08-08T18:00'), NOW), false); // a Saturday
  assert.equal(isValidStart(dubai('2026-08-03T18:00'), NOW), true);
});
