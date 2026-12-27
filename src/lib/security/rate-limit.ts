interface Bucket {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __clinicRateLimitBuckets?: Map<string, Bucket>;
};

const buckets =
  globalForRateLimit.__clinicRateLimitBuckets ??
  (globalForRateLimit.__clinicRateLimitBuckets = new Map<string, Bucket>());

export function checkRateLimit(
  key: string,
  limit = 30,
  windowMs = 5 * 60 * 1000,
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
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
