// ============================================================================
//  Answers the question "which times can I pick?"
//  The page calls this when it loads.
// ============================================================================

import { DateTime } from 'luxon';
import { config } from '../lib/config.js';
import { allGridStarts, bookableStarts, slotKey, keyToStart } from '../lib/slots.js';
import { getSlots } from '../lib/store.js';

export default async function handler(req, res) {
  try {
    const now = DateTime.utc();

    // Look up every time on the calendar to see which are already spoken for.
    const keys = allGridStarts(now).map(slotKey);
    const taken = await getSlots(keys);
    const takenStarts = [...taken.keys()].map(keyToStart);

    const available = bookableStarts(takenStarts, now).map((start) => start.toUTC().toISO());

    res.status(200).json({
      sessionName: config.sessionName,
      sessionMinutes: config.sessionMinutes,
      price: config.price,
      timezone: config.timezone,
      timezoneLabel: config.timezoneLabel,
      eyebrow: config.pageEyebrow,
      headline: config.pageHeadline,
      subhead: config.pageSubhead,
      heroImage: config.heroImage,
      heroImageAlt: config.heroImageAlt,
      holdHours: config.holdHours,
      slots: available,
    });
  } catch (error) {
    console.error('slots failed', error);
    res.status(500).json({ error: 'Could not load available times.' });
  }
}
