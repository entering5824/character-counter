import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export { serializeUser } from "./private-access.mjs";

export function createSessionCodec({ secret, ttlSeconds, now = () => Math.floor(Date.now() / 1000) }) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("session secret must contain at least 32 characters");
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 300 || ttlSeconds > 604800) throw new Error("invalid session lifetime");
  const key = createHash("sha256").update(secret).digest();
  const sign = (body) => createHmac("sha256", key).update(body).digest("base64url");
  return {
    issue(user) {
      const time = now();
      const body = Buffer.from(JSON.stringify({ sub: user.username, sv: Number(user.sessionVersion || 0), se: user.sessionEpoch || "", iat: time, exp: time + ttlSeconds })).toString("base64url");
      return `${body}.${sign(body)}`;
    },
    verify(token) {
      const [body, signature, extra] = String(token ?? "").split(".");
      if (!body || !signature || extra || body.length > 4096) return null;
      const expected = Buffer.from(sign(body));
      const supplied = Buffer.from(signature);
      if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
      try {
        const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
        return typeof payload?.sub === "string" && payload.sub && Number.isInteger(payload.sv) && payload.sv >= 0 && Number.isFinite(payload.exp) && payload.exp >= now() ? payload : null;
      } catch { return null; }
    },
  };
}
