const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/**
 * Sliding one-minute window per key (client IP).
 * ponytail: in-memory, so each serverless instance counts separately and restarts reset it.
 * Move to a shared store (e.g. Upstash Redis) if abuse becomes a real problem.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  now = Date.now(),
): { ok: true } | { ok: false; retryAfterSec: number } {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false, retryAfterSec: Math.ceil((WINDOW_MS - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) hits.clear(); // bound memory
  return { ok: true };
}
