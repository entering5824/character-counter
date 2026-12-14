import { clientBucket } from "./security-store.mjs";

/** @param {{secret?: string, hostnames?: string[], enabled?: boolean, store?: any, spikeThreshold?: number, verifyFetch?: any, log?: (entry: any) => void}} options */
export function createRegistrationGuard({ secret = "", hostnames = [], enabled = false, store, spikeThreshold = 50, verifyFetch = fetch, log = (entry) => console.warn(JSON.stringify(entry)) } = {}) {
  let active = 0;
  const event = (reason) => log({ event: "registration_security", reason, time: new Date().toISOString() });
  return async (req, res, next) => {
    if (!enabled || !store || !secret || !hostnames.length) { event("not_configured"); return res.status(503).json({ error: "registration unavailable" }); }
    if (active >= 2) { event("capacity"); return res.status(503).json({ error: "registration temporarily busy" }); }
    active++;
    let passed = false;
    try {
      for (const [scope, subject, limit] of [["register-global", "global", 200], ["register-ip", clientBucket(req.ip || req.socket.remoteAddress), 5]]) {
        const result = await store.charge(scope, subject, limit, 900000);
        if (scope === "register-global" && result.count === spikeThreshold) event("spike_threshold");
        if (!result.allowed) { event("rate_limited"); res.set("Retry-After", String(result.retryAfter)); return res.status(429).json({ error: "too many registration attempts" }); }
      }
      const { username, password, turnstileToken } = req.body || {};
      if (typeof username !== "string" || !/^[a-zA-Z0-9_.-]{3,80}$/.test(username.trim()) || typeof password !== "string" || password.length < 8 || password.length > 500 || typeof turnstileToken !== "string" || !turnstileToken.length || turnstileToken.length > 2048) { event("invalid_input"); return res.status(400).json({ error: "invalid registration input" }); }
      if (!await store.claimToken(turnstileToken)) { event("replay"); return res.status(400).json({ error: "verification failed" }); }
      const response = await verifyFetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret, response: turnstileToken }), signal: AbortSignal.timeout(5000) });
      const result = response.ok ? await response.json() : null;
      if (!result?.success || result.action !== "register" || !hostnames.includes(result.hostname)) { event("verification_failed"); return res.status(400).json({ error: "verification failed" }); }
      req.releaseRegistrationSlot = () => { active--; };
      passed = true;
      event("verified");
      return next();
    } catch { event("dependency_unavailable"); return res.status(503).json({ error: "registration unavailable" }); }
    finally { if (!passed) active--; }
  };
}
