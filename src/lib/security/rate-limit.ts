interface Bucket {
  timestamps: number[];
}

const MAX_RATE_BUCKETS = 2000;

const globalForRateLimit = globalThis as unknown as {
  __clinicRateLimitBuckets?: Map<string, Bucket>;
};

const buckets =
  globalForRateLimit.__clinicRateLimitBuckets ??
  (globalForRateLimit.__clinicRateLimitBuckets = new Map<string, Bucket>());

function pruneBuckets(cutoff: number): void {
  if (buckets.size <= MAX_RATE_BUCKETS) return;
  for (const [k, b] of buckets.entries()) {
    const active = b.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      buckets.delete(k);
    } else {
      b.timestamps = active;
    }
    if (buckets.size <= MAX_RATE_BUCKETS * 0.8) break;
  }
  while (buckets.size > MAX_RATE_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

export function checkRateLimit(
  key: string,
  limit = 30,
  windowMs = 5 * 60 * 1000,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  pruneBuckets(cutoff);

  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, entry);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);
  return {
    allowed: true,
    remaining: Math.max(0, limit - entry.timestamps.length),
    retryAfterSec: 0,
  };
}
