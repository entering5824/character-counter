import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const USER_PERMISSIONS = ["state:read", "state:write", "count:write", "obs_preset:read", "obs_preset:write", "stream_session:read", "stream_session:write"];
const ADMIN_PERMISSIONS = [...USER_PERMISSIONS, "equipment:write", "marketplace:read", "marketplace:write", "marketplace:review", "analytics:read", "events:read", "moderation:read", "moderation:write", "ops:read", "metrics:read", "backup:export", "role:manage"];
const required = {
  control: ["role:manage"], settings: ["equipment:write"], analytics: ["analytics:read"],
  catalog: ["equipment:write"], operations: ["ops:read", "backup:export"],
};

export function serializeUser(user) {
  const role = user.role === "admin" ? "admin" : "user";
  const admin = user.active !== false && role === "admin";
  const allowed = admin ? ADMIN_PERMISSIONS : USER_PERMISSIONS;
  const permissions = user.permissions === undefined ? [...allowed] : allowed.filter(p => Array.isArray(user.permissions) && user.permissions.includes(p));
  const privateCapabilities = Object.fromEntries(Object.entries(required).map(([name, needs]) => [name, admin && needs.every(p => permissions.includes(p))]));
  return {
    id: String(user._id ?? ""), username: String(user.username ?? ""), role,
    active: user.active !== false, privateControl: privateCapabilities.control, privateCapabilities, permissions,
    createdAt: user.createdAt ?? null, updatedAt: user.updatedAt ?? null,
  };
}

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
