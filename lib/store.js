// ============================================================================
//  Where bookings are kept.
//
//  This uses Upstash Redis — a small free database that Vercel can add to
//  your project in two clicks. The clever part: a held booking is stored
//  with a 24-hour self-destruct timer, so expired holds disappear on their
//  own. Nothing has to run on a schedule to clean them up.
//
//  When you mark a booking as paid, we simply remove the timer.
// ============================================================================

import { Redis } from '@upstash/redis';
import { config } from './config.js';

const redis = Redis.fromEnv();

function parse(value) {
  if (value == null) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}

/** Read many slots at once. Returns a Map of key -> booking (or nothing). */
export async function getSlots(keys) {
  const found = new Map();
  if (keys.length === 0) return found;

  // Redis has a limit on how much we can ask for in one go, so chunk it.
  const chunkSize = 100;
  for (let i = 0; i < keys.length; i += chunkSize) {
    const chunk = keys.slice(i, i + chunkSize);
    const values = await redis.mget(...chunk);
    chunk.forEach((key, index) => {
      const booking = parse(values[index]);
      if (booking) found.set(key, booking);
    });
  }
  return found;
}

export async function getSlot(key) {
  return parse(await redis.get(key));
}

/**
 * Claim a slot. Fails (returns false) if somebody already has it.
 * 'NX' means "only if it doesn't exist yet" — this is what stops two people
 * booking the same time at the same moment.
 */
export async function holdSlot(key, booking) {
  const result = await redis.set(key, JSON.stringify(booking), {
    nx: true,
    ex: config.holdHours * 60 * 60,
  });
  return result === 'OK';
}

/** Mark as paid: overwrite with confirmed status and drop the self-destruct. */
export async function confirmSlot(key, booking) {
  await redis.set(key, JSON.stringify({ ...booking, status: 'confirmed' }));
}

export async function releaseSlot(key) {
  await redis.del(key);
}

/**
 * A short-lived lock so two people can't slip past each other's buffer check
 * on the same evening. Held for a few seconds at most.
 */
export async function withDayLock(day, fn) {
  const lockKey = `lock:${day}`;
  const gotLock = await redis.set(lockKey, '1', { nx: true, ex: 10 });
  if (!gotLock) {
    throw new Error('BUSY');
  }
  try {
    return await fn();
  } finally {
    await redis.del(lockKey);
  }
}
