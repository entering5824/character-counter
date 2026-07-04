export function createFixedWindowRateLimiter(options = {}) {
  const limit = options.limit ?? 30;
  const windowMs = options.windowMs ?? 60_000;
  const now = options.now ?? Date.now;
  const requestsByKey = new Map();

  return function fixedWindowRateLimit(req, res, next) {
    const key = String(req.ip ?? req.socket?.remoteAddress ?? "unknown");
    const currentTime = now();
    const current = requestsByKey.get(key);
    const entry = !current || currentTime >= current.resetAt
      ? { count: 0, resetAt: currentTime + windowMs }
      : current;
    entry.count += 1;
    requestsByKey.set(key, entry);

    res.setHeader("X-RateLimit-Limit", String(limit));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, limit - entry.count)));
    if (entry.count > limit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({ error: "too many requests" });
    }
    return next();
  };
}
