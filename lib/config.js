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
  // The small label above the headline. Keep it short — it's set in capitals.
  pageEyebrow: 'AI CONSULTING',
  pageHeadline: 'Book an AI Consulting session',
  pageSubhead: 'One hour, one-to-one, over Google Meet.',

  // --- Your photo ----------------------------------------------------------
  // Upload a picture to the project and put its filename here, e.g.
  // '/photo.jpg'. It appears beside the headline on wide screens and above
  // the times on a phone.
  //
  // Leave it as '' and the page simply doesn't show a picture — the layout
  // adjusts on its own, it won't look broken.
  heroImage: '/photo.jpg',

  // Describes the picture for people using a screen reader, and shows if the
  // image ever fails to load.
  heroImageAlt: 'Kheizaran running an AI consulting session',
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
