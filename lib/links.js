// ============================================================================
//  Works out where this site lives, so the links inside your alert email
//  point somewhere real.
// ============================================================================

/**
 * The address the request actually arrived on is trusted first, because it is
 * correct by definition. PUBLIC_BASE_URL only overrides that, and only when
 * it is a real web address — a typo like "kheizaran.bookingapp" is ignored
 * rather than producing links that go nowhere.
 */
export function baseUrl(req) {
  const configured = (process.env.PUBLIC_BASE_URL || '').trim();

  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return configured.replace(/\/$/, '');
      }
      console.warn(`PUBLIC_BASE_URL "${configured}" is not http or https — ignoring it.`);
    } catch {
      console.warn(
        `PUBLIC_BASE_URL "${configured}" is not a web address. It should look like ` +
        `https://your-site.vercel.app. Using the address this request came in on instead.`
      );
    }
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  return `${proto}://${host}`;
}
