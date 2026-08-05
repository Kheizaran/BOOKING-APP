// ============================================================================
//  YOUR SETTINGS — this is the only file you should ever need to change.
//  Everything about your booking page is controlled from here.
//  If you want something different, tell Claude "change X in config.js".
// ============================================================================

export const config = {
  // --- What you're selling -------------------------------------------------
  sessionName: 'AI Consulting',
  sessionMinutes: 60,
  price: '$50',
  // The same price as Persian readers should see it. Kept next to the line
  // above so the two never drift apart.
  priceFa: '۵۰ دلار',

  // --- Your timezone -------------------------------------------------------
  // Dubai is UTC+4 all year and never changes for daylight saving,
  // so this one is nice and simple.
  timezone: 'Asia/Dubai',
  timezoneLabel: 'Dubai',
  timezoneLabelFa: 'دبی',

  // --- When you're available ----------------------------------------------
  // Each day gets a list of windows. A window is [start, end] in YOUR time.
  // An empty list [] means you don't work that day.
  //
  // To open up more hours, change '20:00' to '21:00' below — that alone gives
  // you a genuine second booking each evening (e.g. 18:00 then 19:30).
  // To add a day off, replace that day's list with [].
  availability: {
    sunday:    [['18:00', '20:00']],
    monday:    [['18:00', '20:00']],
    tuesday:   [['18:00', '20:00']],
    wednesday: [['18:00', '20:00']],
    thursday:  [['18:00', '20:00']],
    friday:    [['18:00', '20:00']],
    saturday:  [],   // your day off
  },

  // --- Spacing rules -------------------------------------------------------
  // Minutes of breathing room required between two sessions.
  bufferMinutes: 15,

  // How close to right-now someone is allowed to book.
  minimumNoticeHours: 12,

  // How far into the future the calendar opens.
  bookingWindowDays: 30,

  // Start times are offered on this grid, e.g. 30 = 18:00, 18:30, 19:00...
  slotGridMinutes: 30,

  // --- The hold ------------------------------------------------------------
  // How long an unpaid booking keeps the spot before it releases itself.
  // 24 hours, because a human has to see your PayPal message and act on it.
  holdHours: 24,

  // --- Payment -------------------------------------------------------------
  // Leave paypalLink as '' and the confirmation email will say you'll send
  // payment details shortly. Paste a paypal.me link here and the email will
  // include it directly, which usually gets you paid faster.
  paypalLink: '',

  // --- The meeting ---------------------------------------------------------
  // If you have a permanent Google Meet link, paste it here and clients get
  // it in their confirmation email. Leave '' and the email promises to send
  // it before the session.
  meetLink: '',

  // --- Wording on the page -------------------------------------------------
  // The landing section — headline, promise, proof, photo, the hour breakdown
  // — is written directly in index.html, because it is prose and reads better
  // edited in place than as strings in a settings file.
  //
  // The only figures pulled from here are the session length, the price and
  // the hold, so those stay defined in exactly one place.
};

// Maps day names above onto the numbers the date library uses.
export const WEEKDAY_NAMES = {
  1: 'monday',
  2: 'tuesday',
  3: 'wednesday',
  4: 'thursday',
  5: 'friday',
  6: 'saturday',
  7: 'sunday',
};
