// Sliding-window rate limiter, in-process (single `next start` instance —
// if this app ever scales out, swap for Redis). Keys are `scope:userId`.
// Must live on globalThis: server actions and route handlers each get
// their own module instance under Turbopack, and one shared counter is
// the whole point.

type Bucket = number[];

const globalForLimiter = globalThis as unknown as {
  __campRateBuckets?: Map<string, Bucket>;
};

const buckets: Map<string, Bucket> = (globalForLimiter.__campRateBuckets ??= new Map());

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  // opportunistic cleanup so the map can't grow unbounded
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
    }
  }
  return true;
}
