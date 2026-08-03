// ============================================================================
//  Works out which times are actually offerable.
//  You should never need to edit this — change lib/config.js instead.
// ============================================================================

import { DateTime } from 'luxon';
import { config, WEEKDAY_NAMES } from './config.js';

/**
 * Every start time on the grid for a given day, ignoring bookings and notice.
 * Returns luxon DateTimes in your timezone.
 */
function gridStartsForDay(day) {
  const windows = config.availability[WEEKDAY_NAMES[day.weekday]] || [];
  const starts = [];

  for (const [from, to] of windows) {
    const [fromH, fromM] = from.split(':').map(Number);
    const [toH, toM] = to.split(':').map(Number);

    const windowStart = day.set({ hour: fromH, minute: fromM, second: 0, millisecond: 0 });
    const windowEnd = day.set({ hour: toH, minute: toM, second: 0, millisecond: 0 });

    let cursor = windowStart;
    while (cursor.plus({ minutes: config.sessionMinutes }) <= windowEnd) {
      starts.push(cursor);
      cursor = cursor.plus({ minutes: config.slotGridMinutes });
    }
  }

  return starts;
}

/**
 * Every grid start across the whole booking window, whether bookable or not.
 * Used to look up existing bookings.
 */
export function allGridStarts(now = DateTime.utc()) {
  const zone = config.timezone;
  const firstDay = now.setZone(zone).startOf('day');
  const lastDay = now.setZone(zone).plus({ days: config.bookingWindowDays }).startOf('day');

  const starts = [];
  let day = firstDay;
  while (day <= lastDay) {
    starts.push(...gridStartsForDay(day));
    day = day.plus({ days: 1 });
  }
  return starts;
}

/** The storage key for a start time. Looks like: slot:2026-08-05T18:00 */
export function slotKey(start) {
  return 'slot:' + start.setZone(config.timezone).toFormat("yyyy-MM-dd'T'HH:mm");
}

/** Turns a storage key back into a real date. */
export function keyToStart(key) {
  const raw = key.replace(/^slot:/, '');
  return DateTime.fromFormat(raw, "yyyy-MM-dd'T'HH:mm", { zone: config.timezone });
}

/**
 * Two sessions clash if the gap between them is smaller than your buffer.
 */
function clashes(a, b) {
  const gapMs = config.bufferMinutes * 60 * 1000;
  const aStart = a.toMillis();
  const aEnd = a.plus({ minutes: config.sessionMinutes }).toMillis();
  const bStart = b.toMillis();
  const bEnd = b.plus({ minutes: config.sessionMinutes }).toMillis();
  return aStart < bEnd + gapMs && bStart < aEnd + gapMs;
}

/**
 * The times a visitor is allowed to pick right now.
 *
 * takenStarts — start times already held or confirmed.
 */
export function bookableStarts(takenStarts, now = DateTime.utc()) {
  const earliest = now.plus({ hours: config.minimumNoticeHours });
  const latest = now.plus({ days: config.bookingWindowDays });

  return allGridStarts(now).filter((start) => {
    if (start < earliest) return false;
    if (start > latest) return false;
    return !takenStarts.some((taken) => clashes(start, taken));
  });
}

/** Is this a start time we would ever offer? Guards against tampering. */
export function isValidStart(start, now = DateTime.utc()) {
  const earliest = now.plus({ hours: config.minimumNoticeHours });
  const latest = now.plus({ days: config.bookingWindowDays });
  if (start < earliest || start > latest) return false;
  return allGridStarts(now).some((s) => s.toMillis() === start.toMillis());
}
