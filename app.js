// ============================================================================
//  Runs in the visitor's browser.
//
//  It asks the server which times are free, shows them in the VISITOR'S OWN
//  timezone (so nobody accidentally books 3am), and sends the booking back.
// ============================================================================


// ============================================================================
//  Wording, per language.
//
//  The page tells us which it is via <html lang="..">, so /fa and / share one
//  script and one booking card. Add a language by adding a block here.
// ============================================================================

const LANG = document.documentElement.lang === 'fa' ? 'fa' : 'en';

const WORDS = {
  en: {
    locale: undefined,                    // let the browser choose
    fineprint: (h) => `No payment now. I'll email you the details and hold your spot for ${h} hours.`,
    noTimes: 'No times open at the moment. Please check back soon.',
    loadFailed: 'Could not load available times. Please refresh the page.',
    allDubai: (label) => `All times are ${label} time.`,
    yourTime: (zone, label) => `Times are shown in your local time (${zone}). I'm in ${label}.`,
    chosen: (date, time) => `${date} at ${time}`,
    duration: (m) => `${m} minutes`,
    price: (info) => info.price,
    thatsMine: (time, label) => `That's ${time} ${label} time.`,
    needName: 'Please enter your name.',
    needEmail: 'Please enter a valid email address.',
    hold: 'Hold this spot',
    holding: 'Holding your spot…',
    offline: 'Could not reach the server. Please check your connection and try again.',
    wentWrong: 'Something went wrong. Please try again.',
    done: (email, hours) =>
      `I've emailed ${email} with everything you need, including how to pay. ` +
      `Your spot is held for ${hours} hours. See you soon.`,
    errors: {
      name: 'Please enter your name.',
      email: 'Please enter a valid email address.',
      slot: 'That time is not available. Please pick another.',
      taken: 'Sorry, that time was just taken. Please pick another.',
      busy: 'Someone else is booking right now. Please try again in a moment.',
      email_failed: 'We could not send your confirmation email, so the booking was not kept. Please try again.',
      server: 'Something went wrong. Please try again.',
    },
  },

  fa: {
    // Gregorian calendar, Persian digits — see lib/email.js for why the
    // calendar has to be forced.
    locale: 'fa-u-ca-gregory',
    fineprint: (h) => `الان پرداختی لازم نیست. جزئیات را برایتان ایمیل می‌کنم و جای شما را ${h} ساعت نگه می‌دارم.`,
    noTimes: 'فعلاً وقت خالی نیست. کمی بعد دوباره سر بزنید.',
    loadFailed: 'وقت‌های خالی بارگذاری نشد. لطفاً صفحه را دوباره باز کنید.',
    allDubai: (label) => `همهٔ ساعت‌ها به وقت ${label} است.`,
    yourTime: (zone, label) => `ساعت‌ها به وقت محلی شما نشان داده می‌شود (${zone}). من در ${label} هستم.`,
    chosen: (date, time) => `${date} ساعت ${time}`,
    duration: (m) => `${faDigits(m)} دقیقه`,
    price: (info) => info.priceFa || info.price,
    thatsMine: (time, label) => `یعنی ساعت ${time} به وقت ${label}.`,
    needName: 'لطفاً نامتان را بنویسید.',
    needEmail: 'لطفاً یک ایمیل معتبر بنویسید.',
    hold: 'این وقت را نگه دار',
    holding: 'در حال نگه داشتن…',
    offline: 'به سرور وصل نشدیم. اینترنتتان را بررسی کنید و دوباره امتحان کنید.',
    wentWrong: 'مشکلی پیش آمد. لطفاً دوباره امتحان کنید.',
    done: (email, hours) =>
      `همهٔ جزئیات را به ${email} ایمیل کردم، از جمله روش پرداخت. ` +
      `جای شما ${hours} ساعت نگه داشته می‌شود. منتظر دیدنتان هستم.`,
    errors: {
      name: 'لطفاً نامتان را بنویسید.',
      email: 'لطفاً یک ایمیل معتبر بنویسید.',
      slot: 'این وقت در دسترس نیست. لطفاً وقت دیگری انتخاب کنید.',
      taken: 'متأسفم، این وقت همین الان گرفته شد. لطفاً وقت دیگری انتخاب کنید.',
      busy: 'همین حالا کس دیگری در حال رزرو است. چند لحظه بعد دوباره امتحان کنید.',
      email_failed: 'ایمیل تأییدتان فرستاده نشد، برای همین رزرو ثبت نشد. لطفاً دوباره امتحان کنید.',
      server: 'مشکلی پیش آمد. لطفاً دوباره امتحان کنید.',
    },
  },
};

/** ۰۱۲۳۴۵۶۷۸۹ — for prose. Times keep Latin digits on purpose. */
function faDigits(value) {
  return String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

const t = WORDS[LANG];

const el = (id) => document.getElementById(id);

/** Sets text on an element if the page still has it. */
function setText(id, value) {
  const node = el(id);
  if (node) node.textContent = value;
}

const state = {
  info: null,
  byDay: new Map(),   // "2026-08-05" (visitor's local day) -> [Date, Date...]
  selectedDay: null,
  selectedSlot: null,
  visitorZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  sameClock: false,   // does the visitor's clock match Dubai's?
};

// --- Formatting helpers -----------------------------------------------------

const fmtTime = (date, zone) =>
  new Intl.DateTimeFormat(t.locale, {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone,
    numberingSystem: 'latn',   // times must never be misread
  }).format(date);

const fmtLongDate = (date, zone) =>
  new Intl.DateTimeFormat(t.locale, {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: zone,
  }).format(date);

const localDayKey = (date) =>
  new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);

function show(step) {
  for (const id of ['step-loading', 'step-pick', 'step-details', 'step-done']) {
    el(id).hidden = id !== step;
  }
}

// --- Load ------------------------------------------------------------------

async function load() {
  try {
    const response = await fetch('/api/slots');
    if (!response.ok) throw new Error('bad response');
    const info = await response.json();
    state.info = info;

    // The landing section's words are written by hand in index.html. Only the
    // figures that live in the settings file are filled in here, and each one
    // is optional — a redesign that drops an element must not stop the page
    // loading its times.
    setText('duration', t.duration(info.sessionMinutes));
    setText('price', t.price(info));
    setText('hold-hours', LANG === 'fa' ? faDigits(info.holdHours) : String(info.holdHours));
    el('fineprint').textContent = t.fineprint(info.holdHours);

    // Group the free times by the visitor's own calendar day.
    for (const iso of info.slots) {
      const date = new Date(iso);
      const key = localDayKey(date);
      if (!state.byDay.has(key)) state.byDay.set(key, []);
      state.byDay.get(key).push(date);
    }

    if (info.slots.length === 0) {
      show('step-pick');
      el('empty').textContent = t.noTimes;
      el('empty').hidden = false;
      return;
    }

    // Compare the clocks, not the timezone names: Muscat and Dubai are
    // different names for the same time, so telling a visitor in Muscat to
    // convert would be noise.
    const sample = new Date(info.slots[0]);
    state.sameClock = fmtTime(sample, state.visitorZone) === fmtTime(sample, info.timezone);

    el('tz-note').textContent = state.sameClock
      ? t.allDubai(info.timezoneLabel)
      : t.yourTime(state.visitorZone, info.timezoneLabel);

    renderDays();
    selectDay([...state.byDay.keys()][0]);
    show('step-pick');
  } catch (error) {
    console.error(error);
    show('step-pick');
    el('empty').hidden = false;
    el('empty').textContent = t.loadFailed;
  }
}

// --- Day strip --------------------------------------------------------------

function renderDays() {
  const days = el('days');
  days.textContent = '';

  for (const key of state.byDay.keys()) {
    const sample = state.byDay.get(key)[0];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day';
    button.setAttribute('role', 'tab');
    button.dataset.day = key;
    button.setAttribute('aria-selected', 'false');

    const dow = document.createElement('span');
    dow.className = 'dow';
    dow.textContent = new Intl.DateTimeFormat(t.locale, { weekday: 'short' }).format(sample);

    const dnum = document.createElement('span');
    dnum.className = 'dnum';
    dnum.textContent = new Intl.DateTimeFormat(t.locale, { day: 'numeric' }).format(sample);

    const month = document.createElement('span');
    month.className = 'dow';
    month.textContent = new Intl.DateTimeFormat(t.locale, { month: 'short' }).format(sample);

    button.append(dow, dnum, month);
    button.addEventListener('click', () => selectDay(key));
    days.append(button);
  }
}

function selectDay(key) {
  state.selectedDay = key;

  for (const button of el('days').querySelectorAll('.day')) {
    button.setAttribute('aria-selected', String(button.dataset.day === key));
  }

  const times = el('times');
  times.textContent = '';

  for (const date of state.byDay.get(key) || []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'time';
    button.textContent = fmtTime(date, state.visitorZone);
    button.addEventListener('click', () => chooseSlot(date));
    times.append(button);
  }
}

// --- Details ---------------------------------------------------------------

function chooseSlot(date) {
  state.selectedSlot = date;

  el('chosen-time').textContent =
    t.chosen(fmtLongDate(date, state.visitorZone), fmtTime(date, state.visitorZone));

  el('chosen-mine').textContent = state.sameClock
    ? ''
    : t.thatsMine(fmtTime(date, state.info.timezone), state.info.timezoneLabel);

  el('error').hidden = true;
  show('step-details');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

el('back').addEventListener('click', () => show('step-pick'));

el('form').addEventListener('submit', async (event) => {
  event.preventDefault();

  const button = el('submit');
  const error = el('error');
  error.hidden = true;

  const name = el('name').value.trim();
  const email = el('email').value.trim();

  if (name.length < 2) return fail(t.needName);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(t.needEmail);

  button.disabled = true;
  button.textContent = t.holding;

  try {
    const response = await fetch('/api/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slot: state.selectedSlot.toISOString(),
        name,
        email,
        timezone: state.visitorZone,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      // If the time went while they were typing, send them back to pick again.
      if (response.status === 409) {
        setTimeout(() => window.location.reload(), 2200);
      }
      // The server sends a code so each language can word it itself; its
      // English message is the fallback if we meet a code we don't know.
      return fail(t.errors[result.code] || result.error || t.wentWrong);
    }

    finish(email);
  } catch (networkError) {
    console.error(networkError);
    fail(t.offline);
  } finally {
    button.disabled = false;
    button.textContent = t.hold;
  }

  function fail(message) {
    error.textContent = message;
    error.hidden = false;
    button.disabled = false;
    button.textContent = t.hold;
  }
});

function finish(email) {
  const date = state.selectedSlot;

  el('done-time').textContent =
    t.chosen(fmtLongDate(date, state.visitorZone), fmtTime(date, state.visitorZone));

  el('done-body').textContent = t.done(email, state.info.holdHours);

  show('step-done');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

load();
