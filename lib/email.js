// ============================================================================
//  Sends the two emails: one to your client, one to you.
//
//  These go out through your own Gmail using an "app password" — a special
//  password that only this booking page can use. It cannot read your inbox,
//  and you can cancel it at any time from your Google account.
//
//  To change the wording of an email, edit the text in this file. The parts
//  in ${curly braces} get filled in automatically.
// ============================================================================

import nodemailer from 'nodemailer';
import { config } from './config.js';
import { googleCalendarLink, icsFile, icsAttachment } from './calendar.js';

/**
 * Checks the email settings are actually filled in before we try to send.
 *
 * Without this, a missing password produces the unhelpful nodemailer error
 * "Missing credentials for PLAIN", which doesn't say WHICH setting is empty.
 * This says exactly which one to go and fix in Vercel.
 */
function credentials() {
  const user = (process.env.GMAIL_USER || '').trim();
  // Google shows the app password in four groups; the spaces are decorative.
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

  const missing = [];
  if (!user) missing.push('GMAIL_USER');
  if (!pass) missing.push('GMAIL_APP_PASSWORD');

  if (missing.length > 0) {
    throw new Error(
      `EMAIL NOT CONFIGURED — these environment variables are empty in Vercel: ` +
      `${missing.join(', ')}. Add them under Settings -> Environment Variables ` +
      `(the 16 letters go in the Value box, not the Note box), then redeploy.`
    );
  }

  // A Google app password is always 16 letters once the spaces are removed.
  // Anything else is almost certainly the wrong string pasted in.
  if (pass.length !== 16) {
    console.warn(
      `GMAIL_APP_PASSWORD is ${pass.length} characters after removing spaces; ` +
      `Google app passwords are 16. This is probably the wrong value.`
    );
  }

  return { user, pass };
}

function transport() {
  const { user, pass } = credentials();
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

/** e.g. "Tuesday, 5 August at 18:00" */
function pretty(start, zone) {
  return start.setZone(zone).toFormat("cccc, d LLLL 'at' HH:mm");
}

// --- The email your client gets ---------------------------------------------

export async function sendClientEmail({ to, name, start, clientZone }) {
  const theirTime = pretty(start, clientZone);
  const myTime = pretty(start, config.timezone);
  const sameZone = clientZone === config.timezone;

  const whenLine = sameZone
    ? `${myTime} (${config.timezoneLabel} time)`
    : `${theirTime} your time — that's ${myTime} ${config.timezoneLabel} time`;

  const payment = config.paypalLink
    ? `To lock it in, send ${config.price} here: ${config.paypalLink}`
    : `To lock it in, I'll email you the payment details in a moment — it's ${config.price}.`;

  const meeting = config.meetLink
    ? `We'll meet here: ${config.meetLink}`
    : `I'll send you the Google Meet link before we meet.`;

  const title = `${config.sessionName} with Kheizaran`;
  const details = `${config.sessionMinutes}-minute one-to-one session. ${meeting}`;

  const calendarLink = googleCalendarLink({ start, title, details });
  const invite = icsFile({
    start,
    title,
    details,
    organiser: { name: 'Kheizaran', email: process.env.GMAIL_USER },
    attendee: { name, email: to },
    uid: `${start.toUTC().toISO()}-client@booking`,
  });

  const text = `Hi dear ${name},

Thanks for booking an ${config.sessionName} session with me.

Your spot: ${whenLine}
Length: ${config.sessionMinutes} minutes

${payment}

I'm holding this time for you for ${config.holdHours} hours. After that it opens back up for someone else, so grab it while it's yours.

${meeting}

Put it in your calendar:
${calendarLink}

See you soon. You can email me any time before the meeting if you have questions.

Kheizaran`;

  await transport().sendMail({
    from: `Kheizaran <${process.env.GMAIL_USER}>`,
    to,
    replyTo: process.env.GMAIL_USER,
    subject: `Your ${config.sessionName} session — ${myTime} ${config.timezoneLabel} time`,
    text,
    attachments: [icsAttachment(invite)],
  });
}

// --- The alert you get ------------------------------------------------------

export async function sendOwnerEmail({ name, email, start, clientZone, confirmUrl, releaseUrl }) {
  const owner = (process.env.OWNER_EMAIL || '').trim();
  if (!owner) {
    throw new Error(
      'EMAIL NOT CONFIGURED — OWNER_EMAIL is empty in Vercel, so there is nowhere ' +
      'to send your booking alert. Add it under Settings -> Environment Variables, then redeploy.'
    );
  }

  const title = `${config.sessionName} — ${name}`;
  const details = `${config.price} session with ${name} <${email}>. Their timezone: ${clientZone}.`;

  const calendarLink = googleCalendarLink({ start, title, details });
  const invite = icsFile({
    start,
    title,
    details,
    organiser: { name: 'Kheizaran', email: owner },
    attendee: { name, email },
    uid: `${start.toUTC().toISO()}-owner@booking`,
  });

  const text = `New booking — not paid yet.

Who:   ${name} <${email}>
When:  ${pretty(start, config.timezone)} ${config.timezoneLabel} time
Their timezone: ${clientZone}
Price: ${config.price}

Add it to your calendar:
${calendarLink}

Send them your PayPal details, then:

Mark as PAID and keep this slot:
${confirmUrl}

Free the slot up again:
${releaseUrl}

If you do nothing, the slot releases itself in ${config.holdHours} hours.`;

  await transport().sendMail({
    from: `Booking page <${process.env.GMAIL_USER}>`,
    to: owner,
    replyTo: email,
    subject: `New booking: ${name} — ${pretty(start, config.timezone)}`,
    text,
    attachments: [icsAttachment(invite)],
  });
}
