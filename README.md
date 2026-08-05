# Your booking page

A single page where someone picks a time for an **AI Consulting** session,
the spot is held for them, and everyone gets an email about it.

No accounts. No dashboard. No monthly fee.

---

## How it works, in plain English

1. Someone opens your page on their phone. They see the next 30 days of free
   evenings, **shown in their own timezone** so nobody books 3am by accident.
2. They pick a time and type their name and email.
3. The spot is **held for 24 hours** and two emails go out straight away:
   one to them, one to you.
4. You send them your PayPal details.
5. When they pay, you click **"Mark as PAID"** in your alert email. The spot
   is now permanently theirs.
6. If they never pay, the hold **expires on its own** after 24 hours and the
   evening goes back on the calendar. You don't have to do anything.

Your current rules:

| Setting | Value |
|---|---|
| Session | AI Consulting, 60 minutes, $50 |
| Your hours | Sunday–Friday, 18:00–20:00 Dubai time |
| Saturday | Closed |
| Gap between sessions | 15 minutes |
| Earliest anyone can book | 12 hours from now |
| Furthest ahead | 30 days |
| Hold on an unpaid spot | 24 hours |

**Worth knowing:** a two-hour window fits one session comfortably. The page
offers 18:00, 18:30 and 19:00 — but those overlap, so the first booking takes
the evening. At $50 a session that's about **$1,200/month at full capacity.**
Opening to 21:00 gives you a real second slot each night, which would double
it. See "Things you might want to change".

---

## Setting it up (about 20 minutes, one time)

You'll need three free accounts besides your Gmail: GitHub (you have it),
Vercel, and Upstash. Nothing here costs money at your volume.

### 1. Put it on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in **with GitHub**.
2. Click **Add New → Project**.
3. Find `booking-app` in the list and click **Import**.
4. Don't change any settings. Click **Deploy**.

It'll give you a web address like `booking-app-xyz.vercel.app`. The page won't
work properly yet — it has no database and no way to send email. That's next.

### 2. Add the database

This is where bookings are stored. It's also what makes holds expire by
themselves.

1. In your Vercel project, open the **Storage** tab.
2. Click **Create Database → Upstash → Redis**, and accept the free plan.
3. Connect it to this project.

Vercel fills in the database passwords for you. You don't have to copy anything.

### 3. Let it send email from your Gmail

Google won't let a program use your normal password. You generate a separate
one just for this page.

1. Your Google account needs 2-Step Verification switched on. If it isn't,
   turn it on at [myaccount.google.com/security](https://myaccount.google.com/security).
2. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Name it "Booking page" and click Create.
4. Google shows you **16 letters**. Copy them. You won't see them again.

This password can only send email. It cannot read your inbox, and you can
delete it any time from that same page.

### 4. Fill in the settings

In Vercel: **Settings → Environment Variables**. Add these:

| Name | What to put |
|---|---|
| `GMAIL_USER` | `kheizaran.karampoor@gmail.com` |
| `GMAIL_APP_PASSWORD` | the 16 letters from step 3 |
| `OWNER_EMAIL` | `kheizaran.karampoor@gmail.com` |
| `MANAGE_SECRET` | any long random jumble of letters and numbers you invent |
| `PUBLIC_BASE_URL` | *optional* — leave it out unless you move to your own domain |

`MANAGE_SECRET` is what stops a stranger from guessing the "Mark as PAID"
link. It doesn't matter what it is, only that it's long and nobody else
knows it.

### 5. Redeploy

Go to the **Deployments** tab and redeploy the most recent one. Settings only
take effect on a fresh deploy.

### 6. Test it on yourself

Open your page on your phone. Book a slot using your own email. Check that:

- the confirmation email arrives,
- your alert email arrives,
- the time you booked disappears from the page,
- clicking **Mark as PAID** shows a confirmation screen.

Then click **Free the slot up again** to undo your test booking.

---

## Two pages, two languages

| Address | Language |
|---|---|
| `booking-app-seven-gold.vercel.app` | English |
| `booking-app-seven-gold.vercel.app/fa` | Farsi, right-to-left |

The chip at the top of each page switches to the other. Both share one
booking system — the same calendar, the same held spots, the same emails —
so a booking made on either page appears on both.

Wording for the booking card lives in `app.js`, in the `WORDS` block near the
top: one section per language, side by side. The landing copy is written
directly in `index.html` and `fa/index.html`.

## Getting bookings into your calendar

Every booking email — yours and your client's — carries two ways into a calendar:

- **An "Add to Google Calendar" link.** Click it and Google opens with the
  session already filled in: title, date, time, length, meeting link. You
  press Save. Nothing to set up, no permissions to grant.
- **An attached `session.ics` file.** That's the universal calendar format.
  It works in Apple Calendar and Outlook as well as Google, and on a phone it
  usually opens the calendar app the moment you tap it.

Your client gets both too, so the session lands in their calendar as well and
they're less likely to forget.

**If you'd rather bookings appeared in your calendar automatically**, with no
clicking at all, that's possible — but it needs a Google Cloud project, a
service account, and a key file added to Vercel. It's roughly the same amount
of fiddly setup as the app password was. Worth it once you're taking bookings
most days; not worth it before then. Ask when you want it.

## Things you might want to change

All of these live in one file: **`lib/config.js`**. Tell me which one and
I'll make the change — you don't need to edit it yourself.

- **Work later.** Change `'20:00'` to `'21:00'` to get a real second booking
  each evening.
- **Change the price** or the session length.
- **Take a day off** — set that day to `[]`.
- **Add your Google Meet link** so clients get it immediately. Right now the
  email promises you'll send it.
- **Add a PayPal link** so people can pay without waiting for you. Right now
  the email says you'll send payment details.
- **Shorten or lengthen the hold.**

The wording of both emails is in **`lib/email.js`**, written out in plain
sentences you can read.

---

## When you're ready to take payment automatically

Right now payment is a manual step: you send PayPal details, they pay, you
click a link. That's completely fine to start with, and it costs nothing.

When bookings get frequent enough that clicking gets annoying, Stripe can do
steps 4 and 5 for you — the client pays on the spot and the booking confirms
itself with no involvement from you. The page was built with that in mind, so
it's an addition rather than a rebuild. Just ask.

---

## If something breaks

- **Emails aren't arriving** — the app password is usually the culprit. Check
  it's the 16-letter one, with no spaces.
- **The page says "Could not load available times"** — the database probably
  isn't connected. Check the Storage tab in Vercel.
- **Someone says they booked but you got no alert** — check your spam folder,
  then tell me. The booking is still saved either way.

For anything else, tell me what you clicked and what you saw, and I'll fix it.

---

## For reference: what's in here

| File | What it does |
|---|---|
| `index.html` | the English page |
| `fa/index.html` | the Farsi page |
| `hero.css`, `hero-fa.css` | the landing design, one per language |
| `booking.css` | the booking card, shared by both |
| `app.js` | runs both pages; wording per language at the top |
| `lib/config.js` | **all your settings** |
| `lib/slots.js` | works out which times are free |
| `lib/store.js` | saves bookings, expires holds |
| `lib/email.js` | the two emails |
| `api/slots.js` | tells the page what's available |
| `api/book.js` | takes a booking |
| `api/manage.js` | your confirm / release links |
| `tests/` | checks the scheduling rules are right |
