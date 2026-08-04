// ============================================================================
//  A setup checker. Open https://your-address.vercel.app/api/health in a
//  browser and it tells you which settings are filled in and which are empty.
//
//  It never shows the actual values — only whether something is there, and
//  how long it is. Safe to open, safe to leave in place.
// ============================================================================

const REQUIRED = [
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
  'OWNER_EMAIL',
  'MANAGE_SECRET',
];

// Not required: the site works out its own address from the incoming request.
const OPTIONAL = ['PUBLIC_BASE_URL'];

export default async function handler(req, res) {
  const settings = {};
  const missing = [];

  for (const name of REQUIRED) {
    const value = (process.env[name] || '').trim();
    if (value) {
      settings[name] = `set (${value.length} characters)`;
    } else {
      settings[name] = 'EMPTY — needs fixing';
      missing.push(name);
    }
  }

  const notes = [];

  for (const name of OPTIONAL) {
    const value = (process.env[name] || '').trim();
    if (!value) {
      settings[name] = 'not set — fine, the site uses its own address';
      continue;
    }
    settings[name] = `set (${value.length} characters)`;
    if (!/^https?:\/\//.test(value)) {
      notes.push(
        `${name} is set to something that isn't a web address, so it is being ignored. ` +
        `Either delete it or make it look like https://your-site.vercel.app`
      );
    }
  }

  // The app password is 16 letters once Google's decorative spaces are gone.
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (pass && pass.length !== 16) {
    notes.push(
      `GMAIL_APP_PASSWORD is ${pass.length} characters without spaces, but a Google ` +
      `app password is always 16. This looks like the wrong value.`
    );
  }

  res.status(200).json({
    ready: missing.length === 0 && notes.length === 0,
    missing,
    notes,
    settings,
    reminder: 'Changing a setting in Vercel does nothing until you redeploy.',
  });
}
