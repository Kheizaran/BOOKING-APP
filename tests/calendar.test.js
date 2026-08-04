// Checks the calendar link and .ics file come out the way calendar apps expect.

import test from 'node:test';
import assert from 'node:assert/strict';
import { DateTime } from 'luxon';
import { googleCalendarLink, icsFile } from '../lib/calendar.js';

// Wednesday 5 August 2026, 18:00 Dubai time = 14:00 UTC.
const START = DateTime.fromISO('2026-08-05T18:00', { zone: 'Asia/Dubai' });

const EVENT = {
  start: START,
  title: 'AI Consulting with Kheizaran',
  details: '60-minute one-to-one session.',
  organiser: { name: 'Kheizaran', email: 'me@example.com' },
  attendee: { name: 'Sara', email: 'sara@example.com' },
  uid: 'test@booking',
};

test('the Google link carries the right hour in UTC', () => {
  const url = new URL(googleCalendarLink(EVENT));
  // 18:00 Dubai is 14:00 UTC, and the session runs an hour.
  assert.equal(url.searchParams.get('dates'), '20260805T140000Z/20260805T150000Z');
  assert.equal(url.searchParams.get('text'), 'AI Consulting with Kheizaran');
  assert.equal(url.searchParams.get('action'), 'TEMPLATE');
});

test('the .ics file has the parts a calendar app requires', () => {
  const ics = icsFile(EVENT);

  for (const required of [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'DTSTART:20260805T140000Z',
    'DTEND:20260805T150000Z',
    'UID:test@booking',
    'END:VEVENT',
    'END:VCALENDAR',
  ]) {
    assert.ok(ics.includes(required), `missing ${required}`);
  }
});

test('the .ics file uses Windows line endings, as the format demands', () => {
  const ics = icsFile(EVENT);
  assert.ok(ics.includes('\r\n'));
  assert.equal(ics.split('\r\n').some((line) => line.endsWith('\r')), false);
});

test('commas in a name cannot break the file', () => {
  const ics = icsFile({ ...EVENT, title: 'Session, part one', details: 'a; b, c' });
  assert.ok(ics.includes('SUMMARY:Session\\, part one'));
  assert.ok(ics.includes('DESCRIPTION:a\\; b\\, c'));
});

test('a session in the second slot lands an hour later', () => {
  const later = DateTime.fromISO('2026-08-05T19:00', { zone: 'Asia/Dubai' });
  const url = new URL(googleCalendarLink({ ...EVENT, start: later }));
  assert.equal(url.searchParams.get('dates'), '20260805T150000Z/20260805T160000Z');
});
