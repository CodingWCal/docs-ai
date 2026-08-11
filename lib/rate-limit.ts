/**
 * Minimal in-memory rate limiter (per-process). Good enough for a demo
 * deployment; swap for a Redis-based limiter when multi-instance traffic
 * grows. Window = fixed bucket; oldest request falls off the back.
 */

interface Bucket {
  hits: number[];
  lastSweep: number;
}

const buckets = new Map<string, Bucket>();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { hits: [], lastSweep: now };
    buckets.set(key, bucket);
  }
  if (now - bucket.lastSweep > windowMs) {
    bucket.hits = [];
    bucket.lastSweep = now;
  }
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    return { allowed: false, remaining: 0 };
  }
  bucket.hits.push(now);
  return { allowed: true, remaining: limit - bucket.hits.length };
}
