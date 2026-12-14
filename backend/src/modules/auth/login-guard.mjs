import { clientBucket } from "./security-store.mjs";

export function createLoginGuard({ store, log = (entry) => console.warn(JSON.stringify(entry)) }) {
  let active = 0;
  return async (req, res, next) => {
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    if (!username || username.length > 80 || typeof req.body?.password !== "string" || !req.body.password.length || req.body.password.length > 500) return res.status(400).json({ error: "invalid login input" });
    if (active >= 32) return res.status(503).json({ error: "login temporarily unavailable" });
    active++;
    try {
      for (const [scope, subject, limit] of [["login-global", "global", 1200], ["login-ip", clientBucket(req.ip || req.socket.remoteAddress), 40], ["login-account", username.toLowerCase(), 20]]) {
        const result = await store.charge(scope, subject, limit, 900000);
        if (!result.allowed) {
          log({ event: "login_security", reason: "rate_limited", time: new Date().toISOString() });
          res.set("Retry-After", String(result.retryAfter));
          return res.status(429).json({ error: "too many login attempts" });
        }
      }
      return next();
    } catch {
      log({ event: "login_security", reason: "dependency_unavailable", time: new Date().toISOString() });
      return res.status(503).json({ error: "login temporarily unavailable" });
    } finally { active--; }
  };
}
