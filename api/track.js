import { countEvent, EVENTS, ipFrom } from './_stats.js';

// crawlers and link-preview fetchers run JS too; they are not visitors
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|bingpreview/i;

/**
 * POST /api/track  { e: "<event>", p: "/path" }
 * Sent by assets/main.js with navigator.sendBeacon, so the body usually arrives
 * as text/plain. Always answers 204: the browser never needs to know the outcome.
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const event = String(body?.e ?? '');
  const path = String(body?.p ?? '');

  // same-site only: a beacon from another origin is someone else's traffic
  const origin = req.headers.origin;
  const sameSite = !origin || /^https:\/\/(www\.)?abdelkerimdassi\.com$/.test(origin);

  if (EVENTS.has(event) && sameSite && !BOT_RE.test(req.headers['user-agent'] || '')) {
    await countEvent(event, { ip: ipFrom(req), path });
  }
  return res.status(204).end();
}
