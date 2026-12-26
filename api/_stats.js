/**
 * Anonymous action counts, kept in Vercel KV. Shared by /api/track (browser
 * clicks), /api/ask and /api/comments (server-side events) and /api/stats (reads).
 * The leading underscore keeps Vercel from deploying this file as its own route.
 *
 * One hash per UTC day, `stats:day:YYYY-MM-DD`, never expires:
 *   <event>          how many times it happened
 *   <event>|u        how many different visitors did it that day
 *   <event>@<path>   which page it happened on
 *
 * "Different visitors" comes from a hash of IP + day + salt, held for two days
 * under `stats:seen:*` and then dropped. The day is part of the hash, so nothing
 * links one visitor across days, and no raw IP is ever stored.
 */
import { kv } from '@vercel/kv';
import { createHash, timingSafeEqual } from 'node:crypto';

export const EVENTS = new Set([
  // contact intent: the ones that matter
  'email_click',     // a mailto: link
  'email_copy',      // "Copy email address" in the Ctrl+K palette
  'call_book',       // a Calendly link or the palette's "Book a call"
  'linkedin_click',
  'github_click',
  'x_click',
  'qirat_click',     // the live Qirat app
  // engagement
  'ask_open',        // opened the "Ask my AI" panel
  'ask_question',    // server-side: a question reached /api/ask
  'ask_answered',    // server-side: /api/ask returned an answer
  'palette_open',    // Ctrl/⌘ K or "/"
  'cv_pdf',          // opened or downloaded the CV PDF
  'cv_print',        // the old print button on the resume, kept so past counts still show
  'lang_switch',     // EN <-> FR
  'share_copy',      // copied an article link
  'article_listen',  // started text-to-speech on an article
  'comment_post',    // server-side: a blog comment was saved
]);

const PATH_RE = /^\/[a-z0-9/-]{0,100}$/;
const IP_DAILY_CAP = 60;      // events one visitor can add per day; the rest are dropped
const TWO_DAYS = 172800;
const SALT = process.env.STATS_SALT || 'abdelkerimdassi.com/stats';

export const today = (d = new Date()) => d.toISOString().slice(0, 10);

export function ipFrom(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' ? fwd.split(',')[0].trim() : '') || 'unknown';
}

/** The page a same-site request came from, for server-side events. */
export function pathFrom(req) {
  try { return new URL(req.headers.referer).pathname; } catch { return ''; }
}

const visitorId =(ip, day) => createHash('sha256').update(`${SALT}|${day}|${ip}`).digest('hex').slice(0, 20);

/**
 * Count one event. Never throws: a stats failure must not break the request
 * that triggered it. Returns true when the event was recorded.
 */
export async function countEvent(event, { ip = 'unknown', path = '' } = {}) {
  if (!EVENTS.has(event)) return false;
  try {
    const day = today();
    const who = visitorId(ip, day);

    const n = await kv.incr(`stats:rl:${day}:${who}`);
    if (n === 1) await kv.expire(`stats:rl:${day}:${who}`, TWO_DAYS);
    if (n > IP_DAILY_CAP) return false;

    const first = await kv.set(`stats:seen:${day}:${event}:${who}`, 1, { nx: true, ex: TWO_DAYS });
    const key = `stats:day:${day}`;
    const p = kv.pipeline();
    p.hincrby(key, event, 1);
    if (first) p.hincrby(key, `${event}|u`, 1);
    if (path && PATH_RE.test(path)) p.hincrby(key, `${event}@${path.replace(/\/$/, '') || '/'}`, 1);
    await p.exec();
    return true;
  } catch (err) {
    console.warn('stats: could not count', event, err?.message);
    return false;
  }
}

/** Every day from `from` to `to` inclusive, as YYYY-MM-DD strings. */
export function daysBetween(from, to) {
  const out = [];
  for (let d = new Date(`${from}T00:00:00Z`); today(d) <= to; d.setUTCDate(d.getUTCDate() + 1)) out.push(today(d));
  return out;
}

/** Raw day hashes plus totals, for /api/stats. */
export async function readStats(from, to) {
  const days = daysBetween(from, to);
  const p = kv.pipeline();
  days.forEach(d => p.hgetall(`stats:day:${d}`));
  const rows = days.length ? await p.exec() : [];

  const totals = {};   // event -> { count, visitors }
  const pages = {};    // event -> { path: count }
  const daily = days.map((date, i) => {
    const counts = {};
    for (const [field, raw] of Object.entries(rows[i] || {})) {
      const v = Number(raw) || 0;
      const at = field.indexOf('@');
      if (at > 0) {
        const bucket = (pages[field.slice(0, at)] ||= {});
        const path = field.slice(at + 1);
        bucket[path] = (bucket[path] || 0) + v;
      } else if (field.endsWith('|u')) {
        const ev = field.slice(0, -2);
        (totals[ev] ||= { count: 0, visitors: 0 }).visitors += v;
      } else {
        counts[field] = v;
        (totals[field] ||= { count: 0, visitors: 0 }).count += v;
      }
    }
    return { date, counts };
  });
  return { from, to, totals, pages, daily };
}

/** Constant-time compare so a token can't be probed byte by byte. */
export function tokenMatches(given, expected) {
  if (!expected || !given) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
