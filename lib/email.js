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

function transport() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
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

  const text = `Hi dear ${name},

Thanks for booking an ${config.sessionName} session with me.

Your spot: ${whenLine}
Length: ${config.sessionMinutes} minutes

${payment}

I'm holding this time for you for ${config.holdHours} hours. After that it opens back up for someone else, so grab it while it's yours.

${meeting}

See you soon. You can email me any time before the meeting if you have questions.

Kheizaran`;

  await transport().sendMail({
    from: `Kheizaran <${process.env.GMAIL_USER}>`,
    to,
    replyTo: process.env.GMAIL_USER,
    subject: `Your ${config.sessionName} session — ${myTime} ${config.timezoneLabel} time`,
    text,
  });
}

// --- The alert you get ------------------------------------------------------

export async function sendOwnerEmail({ name, email, start, clientZone, confirmUrl, releaseUrl }) {
  const text = `New booking — not paid yet.

Who:   ${name} <${email}>
When:  ${pretty(start, config.timezone)} ${config.timezoneLabel} time
Their timezone: ${clientZone}
Price: ${config.price}

Send them your PayPal details, then:

Mark as PAID and keep this slot:
${confirmUrl}

Free the slot up again:
${releaseUrl}

If you do nothing, the slot releases itself in ${config.holdHours} hours.`;

  await transport().sendMail({
    from: `Booking page <${process.env.GMAIL_USER}>`,
    to: process.env.OWNER_EMAIL,
    replyTo: email,
    subject: `New booking: ${name} — ${pretty(start, config.timezone)}`,
    text,
  });
}
