// ============================================================================
//  Takes a booking: holds the spot, then sends the two emails.
// ============================================================================

import { DateTime } from 'luxon';
import { config } from '../lib/config.js';
import { allGridStarts, bookableStarts, slotKey, keyToStart, isValidStart } from '../lib/slots.js';
import { getSlots, holdSlot, releaseSlot, withDayLock } from '../lib/store.js';
import { sendClientEmail, sendOwnerEmail } from '../lib/email.js';
import { signSlot } from '../lib/auth.js';

const EMAIL_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function baseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  return `${proto}://${host}`;
}

/** Only trust a timezone the server actually recognises. */
function safeZone(zone) {
  try {
    if (zone && DateTime.local().setZone(zone).isValid) return zone;
  } catch {
    /* fall through */
  }
  return config.timezone;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { slot, name, email, timezone } = req.body || {};

    // --- Check what the visitor sent us -----------------------------------
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }
    if (!EMAIL_SHAPE.test(cleanEmail) || cleanEmail.length > 200) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const now = DateTime.utc();
    const start = DateTime.fromISO(String(slot || ''), { zone: 'utc' });
    if (!start.isValid || !isValidStart(start, now)) {
      return res.status(400).json({ error: 'That time is not available. Please pick another.' });
    }

    const clientZone = safeZone(timezone);
    const key = slotKey(start);
    const day = start.setZone(config.timezone).toFormat('yyyy-MM-dd');

    const booking = {
      status: 'held',
      name: cleanName,
      email: cleanEmail,
      timezone: clientZone,
      startUtc: start.toUTC().toISO(),
      createdAt: now.toISO(),
    };

    // --- Claim the spot ----------------------------------------------------
    // The day lock stops two people booking overlapping times in the same
    // split second. It is released as soon as we're done.
    await withDayLock(day, async () => {
      const keys = allGridStarts(now).map(slotKey);
      const taken = await getSlots(keys);
      const takenStarts = [...taken.keys()].map(keyToStart);

      const stillFree = bookableStarts(takenStarts, now)
        .some((s) => s.toMillis() === start.toMillis());

      if (!stillFree) {
        const error = new Error('TAKEN');
        error.code = 'TAKEN';
        throw error;
      }

      const claimed = await holdSlot(key, booking);
      if (!claimed) {
        const error = new Error('TAKEN');
        error.code = 'TAKEN';
        throw error;
      }
    });

    // --- Tell the client ---------------------------------------------------
    // If this fails we give the spot back, otherwise someone would be holding
    // a time they never heard about.
    try {
      await sendClientEmail({ to: cleanEmail, name: cleanName, start, clientZone });
    } catch (error) {
      console.error('client email failed', error);
      await releaseSlot(key);
      return res.status(502).json({
        error: 'We could not send your confirmation email, so the booking was not kept. Please try again.',
      });
    }

    // --- Tell you ----------------------------------------------------------
    // If this fails the booking still stands; we just log it.
    try {
      const token = signSlot(key);
      const root = baseUrl(req);
      const link = (action) =>
        `${root}/api/manage?slot=${encodeURIComponent(key)}&token=${token}&action=${action}`;

      await sendOwnerEmail({
        name: cleanName,
        email: cleanEmail,
        start,
        clientZone,
        confirmUrl: link('confirm'),
        releaseUrl: link('release'),
      });
    } catch (error) {
      console.error('owner email failed', error);
    }

    return res.status(200).json({
      ok: true,
      startUtc: start.toUTC().toISO(),
      holdHours: config.holdHours,
    });
  } catch (error) {
    if (error.code === 'TAKEN') {
      return res.status(409).json({ error: 'Sorry, that time was just taken. Please pick another.' });
    }
    if (error.message === 'BUSY') {
      return res.status(409).json({ error: 'Someone else is booking right now. Please try again in a moment.' });
    }
    console.error('booking failed', error);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
