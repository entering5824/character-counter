import { clientBucket } from "./security-store.mjs";

export function createLoginGuard({ store, secret = "", hostnames = /** @type {string[]} */ ([]), verifyFetch = fetch, log = (entry) => console.warn(JSON.stringify(entry)) }) {
  let active = 0;
  return async (req, res, next) => {
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    if (!username || username.length > 80 || typeof req.body?.password !== "string" || !req.body.password.length || req.body.password.length > 500) return res.status(400).json({ error: "invalid login input" });
    if (active >= 32) return res.status(503).json({ error: "login temporarily unavailable" });
    active++;
    let releasePair;
    try {
      const ip = clientBucket(req.ip || req.socket.remoteAddress);
      const account = username.toLowerCase();
      const isLogin = req.method !== "DELETE" && !req.route?.path?.startsWith("/api/auth/password/");
      const pairScope = isLogin ? "login-account-ip" : "password-account-ip";
      for (const [scope, subject, limit] of [["login-ip", ip, 40], ["login-global", "global", 1200], [pairScope, JSON.stringify([account, ip]), 5]]) {
        const result = await store.charge(scope, subject, limit, 900000);
        // Reserve before password verification so concurrent retries cannot bypass the cap.
        if (scope === "login-account-ip") {
          releasePair = async () => {
            try { await result.release?.(); }
            catch { log({ event: "login_security", reason: "release_failed", time: new Date().toISOString() }); }
          };
        }
        if (!result.allowed) {
          log({ event: "login_security", reason: "rate_limited", time: new Date().toISOString() });
          res.set("Retry-After", String(result.retryAfter));
          return res.status(429).json({ error: "too many login attempts" });
        }
      }
      if (isLogin) {
        const result = await store.charge("login-account", account, 20, 900000);
        if (!result.allowed) {
          if (!secret || !hostnames.length) return res.status(503).json({ error: "login verification unavailable" });
          const challenge = () => res.status(403).json({ error: "verification required", code: "TURNSTILE_REQUIRED" });
          const token = req.body.turnstileToken;
          if (typeof token !== "string" || !token || token.length > 2048 || !await store.claimToken(token)) return challenge();
          const response = await verifyFetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ secret, response: token }), signal: AbortSignal.timeout(5000),
          });
          if (!response.ok) throw new Error("verification unavailable");
          const verification = await response.json();
          if (verification?.success !== true || verification.action !== "login" || !hostnames.includes(verification.hostname)) return challenge();
        }
      }
      req.releaseLoginAttempt = releasePair;
      releasePair = undefined;
      return next();
    } catch {
      log({ event: "login_security", reason: "dependency_unavailable", time: new Date().toISOString() });
      return res.status(503).json({ error: "login temporarily unavailable" });
    } finally {
      active--;
      await releasePair?.();
    }
  };
}
