import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';
import type { Db } from './db.ts';
import { RequestError } from './errors.ts';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Turkey has no daylight saving time. */
const TURKEY_OFFSET_MS = 3 * HOUR_MS;
const TOTAL = 'total';

export interface Limits {
  perIpPerHour: number;
  perDay: number;
  /** Key for hashing IP addresses, so the stored values can't be turned back into IPs. */
  hashSecret: string;
}

/** An IPv6 user usually owns a whole /64 network, so all of its addresses count as one. */
export function ipGroup(ip: string): string {
  if (!isIPv6(ip) || ip.includes('.')) return ip.replace(/^::ffff:/i, '');
  const [head = '', tail] = ip.toLowerCase().split('%')[0]!.split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const missing = tail === undefined ? 0 : 8 - start.length - end.length;
  const groups = [...start, ...Array<string>(missing).fill('0'), ...end];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

/** Adds one use unless the limit is reached. Returns the new count, or null when it is reached. */
async function take(db: Db, windowStart: number, key: string, limit: number): Promise<number | null> {
  if (limit < 1) return null;
  const { rows } = await db.query<{ count: number }>(
    `INSERT INTO ai_usage AS u (window_start, ip_hash, count) VALUES ($1, $2, 1)
     ON CONFLICT (window_start, ip_hash) DO UPDATE SET count = u.count + 1 WHERE u.count < $3
     RETURNING u.count`,
    [new Date(windowStart), key, limit]
  );
  return rows[0]?.count ?? null;
}

/** Counts one AI request. Throws when a limit is reached; otherwise returns what the IP has left. */
export async function countRequest(
  db: Db,
  limits: Limits,
  ip: string,
  now = Date.now()
): Promise<number> {
  const hour = Math.floor(now / HOUR_MS) * HOUR_MS;
  const day = Math.floor((now + TURKEY_OFFSET_MS) / DAY_MS) * DAY_MS - TURKEY_OFFSET_MS;
  const ipHash = createHmac('sha256', limits.hashSecret).update(ipGroup(ip)).digest('hex');

  // The IP comes first, so that a blocked user can't use up the daily total for everyone.
  const used = await take(db, hour, ipHash, limits.perIpPerHour);
  if (used === null) {
    throw new RequestError(
      429,
      'rate_limited',
      'Çok fazla istek gönderdin. Lütfen bir süre sonra tekrar dene.',
      Math.ceil((hour + HOUR_MS - now) / 1000)
    );
  }
  const total = await take(db, day, TOTAL, limits.perDay);
  if (total === null) {
    throw new RequestError(
      429,
      'daily_limit',
      'Bugünkü yapay zekâ kullanım sınırı doldu. Lütfen yarın tekrar dene.',
      Math.ceil((day + DAY_MS - now) / 1000)
    );
  }
  if (total === 1) {
    // First request of the day: a good moment to forget old usage.
    await db.query('DELETE FROM ai_usage WHERE window_start < $1', [new Date(now - 2 * DAY_MS)]);
  }
  return limits.perIpPerHour - used;
}
