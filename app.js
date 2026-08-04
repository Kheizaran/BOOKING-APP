// ============================================================================
//  Runs in the visitor's browser.
//
//  It asks the server which times are free, shows them in the VISITOR'S OWN
//  timezone (so nobody accidentally books 3am), and sends the booking back.
// ============================================================================

const el = (id) => document.getElementById(id);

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
  new Intl.DateTimeFormat(undefined, {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone,
  }).format(date);

const fmtLongDate = (date, zone) =>
  new Intl.DateTimeFormat(undefined, {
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

    el('eyebrow').textContent = info.eyebrow;
    el('headline').textContent = info.headline;
    el('subhead').textContent = info.subhead;
    el('duration').textContent = `${info.sessionMinutes} minutes`;
    el('price').textContent = info.price;

    // Show the photo only if one is set AND it actually loads. A missing
    // file leaves a broken-image icon otherwise, which looks worse than
    // having no picture at all.
    if (info.heroImage) {
      const image = el('hero-image');
      image.alt = info.heroImageAlt || '';
      image.addEventListener('load', () => { el('hero-media').hidden = false; });
      image.addEventListener('error', () => { el('hero-media').hidden = true; });
      image.src = info.heroImage;
    }
    el('fineprint').textContent =
      `No payment now. I'll email you the details and hold your spot for ${info.holdHours} hours.`;

    // Group the free times by the visitor's own calendar day.
    for (const iso of info.slots) {
      const date = new Date(iso);
      const key = localDayKey(date);
      if (!state.byDay.has(key)) state.byDay.set(key, []);
      state.byDay.get(key).push(date);
    }

    if (info.slots.length === 0) {
      show('step-pick');
      el('empty').hidden = false;
      return;
    }

    // Compare the clocks, not the timezone names: Muscat and Dubai are
    // different names for the same time, so telling a visitor in Muscat to
    // convert would be noise.
    const sample = new Date(info.slots[0]);
    state.sameClock = fmtTime(sample, state.visitorZone) === fmtTime(sample, info.timezone);

    el('tz-note').textContent = state.sameClock
      ? `All times are ${info.timezoneLabel} time.`
      : `Times are shown in your local time (${state.visitorZone}). I'm in ${info.timezoneLabel}.`;

    renderDays();
    selectDay([...state.byDay.keys()][0]);
    show('step-pick');
  } catch (error) {
    console.error(error);
    show('step-pick');
    el('empty').hidden = false;
    el('empty').textContent = 'Could not load available times. Please refresh the page.';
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
    dow.textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(sample);

    const dnum = document.createElement('span');
    dnum.className = 'dnum';
    dnum.textContent = new Intl.DateTimeFormat(undefined, { day: 'numeric' }).format(sample);

    const month = document.createElement('span');
    month.className = 'dow';
    month.textContent = new Intl.DateTimeFormat(undefined, { month: 'short' }).format(sample);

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
    `${fmtLongDate(date, state.visitorZone)} at ${fmtTime(date, state.visitorZone)}`;

  el('chosen-mine').textContent = state.sameClock
    ? ''
    : `That's ${fmtTime(date, state.info.timezone)} ${state.info.timezoneLabel} time.`;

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

  if (name.length < 2) return fail('Please enter your name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Please enter a valid email address.');

  button.disabled = true;
  button.textContent = 'Holding your spot…';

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
      return fail(result.error || 'Something went wrong. Please try again.');
    }

    finish(email);
  } catch (networkError) {
    console.error(networkError);
    fail('Could not reach the server. Please check your connection and try again.');
  } finally {
    button.disabled = false;
    button.textContent = 'Hold this spot';
  }

  function fail(message) {
    error.textContent = message;
    error.hidden = false;
    button.disabled = false;
    button.textContent = 'Hold this spot';
  }
});

function finish(email) {
  const date = state.selectedSlot;

  el('done-time').textContent =
    `${fmtLongDate(date, state.visitorZone)} at ${fmtTime(date, state.visitorZone)}`;

  el('done-body').textContent =
    `I've emailed ${email} with everything you need, including how to pay. ` +
    `Your spot is held for ${state.info.holdHours} hours. See you soon.`;

  show('step-done');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

load();
