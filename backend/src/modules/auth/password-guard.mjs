import { clientBucket } from "./security-store.mjs";

// Independent windows keep recovery attempts out of login and Turnstile counters.
export function passwordGuard(store, recovering) {
  const prefix = recovering ? "recovery" : "password";
  const windowMs = 15 * 60 * 1000;
  let active = 0;
  return async (req, res, next) => {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || !username.trim() || username.length > 80 ||
        typeof password !== "string" || !password.length || password.length > 500) {
      return res.status(400).json({ error: "invalid input" });
    }
    const unavailable = () => res.status(503).json({ error: "temporarily unavailable" });
    if (!store || active >= 32) return unavailable();
    active++;
    try {
      const ip = clientBucket(req.ip || req.socket.remoteAddress);
      const pair = JSON.stringify([username.trim().toLowerCase(), ip]);
      for (const [scope, key, limit] of [["ip", ip, 40], ["account-ip", pair, 5], ["global", "global", 1200]]) {
        const result = await store.charge(prefix + "-" + scope, key, limit, windowMs);
        if (!result.allowed) {
          return res.set("Retry-After", String(result.retryAfter)).status(429).json({ error: "too many attempts" });
        }
      }
    } catch {
      return unavailable();
    } finally { active--; }
    return next();
  };
}
