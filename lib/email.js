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

/** Keeps a name containing < or & from breaking the HTML version. */
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** e.g. "Tuesday, 5 August at 18:00" — for your own alert email. */
function pretty(start, zone) {
  return start.setZone(zone).toFormat("cccc, d LLLL 'at' HH:mm");
}

/**
 * The same moment written in Farsi, e.g. "چهارشنبه 5 اوت ساعت 18:00".
 *
 * Two deliberate choices in that locale string:
 *
 *   ca-gregory — plain 'fa' makes Intl use the Persian calendar for month
 *     names while luxon still supplies a Gregorian day number, which produces
 *     dates like "5 مرداد" that are simply wrong. Forcing the Gregorian
 *     calendar keeps the day and the month describing the same date.
 *
 *   nu-latn — Latin digits. Times are the one thing in this email that must
 *     not be misread, and every mail client renders 18:00 identically.
 */
function prettyFa(start, zone) {
  return start
    .setZone(zone)
    .reconfigure({ locale: 'fa-u-ca-gregory-nu-latn' })
    .toFormat("cccc d LLLL 'ساعت' HH:mm");
}

// --- The email your client gets ---------------------------------------------

export async function sendClientEmail({ to, name, start, clientZone }) {
  const theirTime = prettyFa(start, clientZone);
  const myTime = prettyFa(start, config.timezone);

  // Compare the times themselves, not the timezone names. Muscat and Dubai
  // are different names for the same clock, and saying "18:30 your time —
  // that's 18:30 Dubai time" reads like a mistake.
  const sameClock = theirTime === myTime;

  const whenLine = sameClock
    ? `${myTime} به وقت ${config.timezoneLabelFa}`
    : `${theirTime} به وقت محلی شما — یعنی ${myTime} به وقت ${config.timezoneLabelFa}`;

  const payment = config.paypalLink
    ? `برای قطعی شدن جلسه، مبلغ ${config.price} رو از این لینک پرداخت کنید: ${config.paypalLink}`
    : `مبلغ جلسه ${config.price} هست. تا چند دقیقه دیگه شخصاً براتون ایمیل می‌زنم — اگر سوالی درباره‌ی جلسه دارید همون‌جا بپرسید، و روش پرداخت رو هم با هم هماهنگ می‌کنیم.`;

  const meeting = config.meetLink
    ? `لینک جلسه: ${config.meetLink}`
    : `لینک گوگل میت رو قبل از جلسه براتون می‌فرستم.`;

  const title = `${config.sessionName} با خیزران`;
  const details = `جلسه‌ی ${config.sessionMinutes} دقیقه‌ای و اختصاصی. ${meeting}`;

  const calendarLink = googleCalendarLink({ start, title, details });
  const invite = icsFile({
    start,
    title,
    details,
    organiser: { name: 'Kheizaran', email: process.env.GMAIL_USER },
    attendee: { name, email: to },
    uid: `${start.toUTC().toISO()}-client@booking`,
  });

  const text = `${name} عزیز، سلام

ممنون که جلسه‌ی ${config.sessionName} رو رزرو کردید.

زمان جلسه: ${whenLine}
مدت جلسه: ${config.sessionMinutes} دقیقه

${payment}

جای شما رو تا ${config.holdHours} ساعت نگه می‌دارم. بعد از اون دوباره برای بقیه آزاد می‌شه.

${meeting}

افزودن به تقویم:
${calendarLink}

منتظر دیدنتون هستم. اگر قبل از جلسه سوالی داشتید، همین ایمیل رو جواب بدید.

خیزران`;

  // Farsi reads right to left, and a plain-text email has no way to say so —
  // some clients would left-align it and push the punctuation to the wrong
  // end. The HTML version sets the direction properly; the plain text above
  // stays as a fallback for anything that won't show HTML.
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;text-align:right">
${text
    .split('\n')
    .map((line) => (line.trim() === '' ? '<br>' : `<div>${escapeHtml(line)}</div>`))
    .join('\n')}
</div>`;

  await transport().sendMail({
    from: `Kheizaran <${process.env.GMAIL_USER}>`,
    to,
    replyTo: process.env.GMAIL_USER,
    subject: `جلسه‌ی ${config.sessionName} شما — ${myTime} به وقت ${config.timezoneLabelFa}`,
    text,
    html,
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
