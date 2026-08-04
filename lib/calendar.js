// ============================================================================
//  Puts bookings into a calendar.
//
//  Two things are produced for every booking:
//
//  1. An "Add to Google Calendar" link. One click and the session is in your
//     calendar, already filled in. Nothing to set up.
//  2. A .ics file attached to the email. That's the universal calendar format
//     — it works in Google Calendar, Apple Calendar and Outlook alike, and on
//     a phone it usually opens the calendar app straight away.
//
//  Your client gets both too, so the session lands in their calendar as well.
// ============================================================================

import { config } from './config.js';

/** Calendar timestamps look like 20260805T140000Z — always in UTC. */
function stamp(dateTime) {
  return dateTime.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
}

function endOf(start) {
  return start.plus({ minutes: config.sessionMinutes });
}

/**
 * A link that opens Google Calendar with the event already filled in.
 * The person just presses Save.
 */
export function googleCalendarLink({ start, title, details }) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${stamp(start)}/${stamp(endOf(start))}`,
    details,
    location: config.meetLink || 'Google Meet — link to follow',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * The contents of a .ics calendar file.
 *
 * Long lines have to be folded and commas escaped, otherwise strict calendar
 * apps reject the file — hence the fiddly bits below.
 */
export function icsFile({ start, title, details, organiser, attendee, uid }) {
  const escape = (text) =>
    String(text).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Booking page//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp(start)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(endOf(start))}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(details)}`,
    `LOCATION:${escape(config.meetLink || 'Google Meet — link to follow')}`,
    `ORGANIZER;CN=${escape(organiser.name)}:mailto:${organiser.email}`,
    `ATTENDEE;CN=${escape(attendee.name)};RSVP=FALSE:mailto:${attendee.email}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  // Calendar files use Windows-style line endings. This is not optional.
  return lines.join('\r\n');
}

/** Wraps the .ics text so nodemailer sends it as a file. */
export function icsAttachment(contents) {
  return {
    filename: 'session.ics',
    content: contents,
    contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
  };
}
