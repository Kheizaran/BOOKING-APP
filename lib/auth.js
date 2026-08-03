// ============================================================================
//  Makes the secret links in your "new booking" alert email.
//
//  Each link carries a signature that only your server can produce, so nobody
//  can guess a link and confirm or cancel bookings on your behalf.
// ============================================================================

import crypto from 'node:crypto';

export function signSlot(slotKey) {
  const secret = process.env.MANAGE_SECRET;
  if (!secret) throw new Error('MANAGE_SECRET is not set');
  return crypto.createHmac('sha256', secret).update(slotKey).digest('hex').slice(0, 32);
}

export function verifySlot(slotKey, token) {
  const expected = signSlot(slotKey);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(token || ''));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
