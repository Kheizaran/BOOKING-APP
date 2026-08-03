// ============================================================================
//  The two buttons in your alert email land here.
//
//  confirm  = you got paid, keep this slot forever
//  release  = give the slot back to the calendar
// ============================================================================

import { DateTime } from 'luxon';
import { config } from '../lib/config.js';
import { verifySlot } from '../lib/auth.js';
import { getSlot, confirmSlot, releaseSlot } from '../lib/store.js';

function page(title, message) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#0f1115;color:#e8eaed;
       display:grid;place-items:center;min-height:100vh;margin:0;padding:24px}
  .card{max-width:420px;text-align:center;background:#191c23;border:1px solid #2a2f3a;
        border-radius:16px;padding:32px}
  h1{font-size:20px;margin:0 0 12px}
  p{margin:0;color:#a8aeba;line-height:1.6}
</style></head>
<body><div class="card"><h1>${title}</h1><p>${message}</p></div></body></html>`;
}

export default async function handler(req, res) {
  const { slot, token, action } = req.query || {};
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  const key = String(slot || '');

  if (!key.startsWith('slot:') || !verifySlot(key, token)) {
    return res.status(403).send(page('Link not valid', 'This link is expired or incorrect.'));
  }

  const booking = await getSlot(key);
  if (!booking) {
    return res.status(404).send(
      page('Nothing here', 'This booking has already been released or the hold ran out.')
    );
  }

  const when = DateTime.fromISO(booking.startUtc)
    .setZone(config.timezone)
    .toFormat("cccc, d LLLL 'at' HH:mm");

  if (action === 'confirm') {
    await confirmSlot(key, booking);
    return res.status(200).send(
      page('Marked as paid', `${booking.name} is confirmed for ${when} ${config.timezoneLabel} time. This slot is now yours to keep.`)
    );
  }

  if (action === 'release') {
    await releaseSlot(key);
    return res.status(200).send(
      page('Slot released', `${when} is open for bookings again.`)
    );
  }

  return res.status(400).send(page('Unknown action', 'That link did not say what to do.'));
}
