import { readStats, today, tokenMatches } from './_stats.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 400;

/**
 * GET /api/stats?from=YYYY-MM-DD&to=YYYY-MM-DD
 * Authorization: Bearer <ADMIN_TOKEN>
 *
 * Read by the private /stats page. Without ADMIN_TOKEN set in Vercel, every
 * request is refused. Defaults to the last 90 days.
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method not allowed' });
  }

  if (!process.env.ADMIN_TOKEN) {
    return res.status(503).json({ error: 'ADMIN_TOKEN is not set in Vercel, so stats are locked' });
  }
  const auth = String(req.headers.authorization || '');
  const given = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!tokenMatches(given, process.env.ADMIN_TOKEN)) {
    return res.status(401).json({ error: 'wrong token' });
  }

  const to = DATE_RE.test(req.query?.to || '') ? req.query.to : today();
  const ninetyAgo = new Date(`${to}T00:00:00Z`);
  ninetyAgo.setUTCDate(ninetyAgo.getUTCDate() - 89);
  const from = DATE_RE.test(req.query?.from || '') ? req.query.from : today(ninetyAgo);

  const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 + 1;
  if (!(span >= 1 && span <= MAX_DAYS)) {
    return res.status(400).json({ error: `pick a range of 1 to ${MAX_DAYS} days` });
  }

  try {
    return res.status(200).json(await readStats(from, to));
  } catch (err) {
    console.error('stats: read failed', err?.message);
    return res.status(502).json({ error: 'could not read KV' });
  }
}
