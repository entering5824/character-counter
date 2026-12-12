import crypto from "node:crypto";
import { getConfig } from "./config.mjs";
import { USER_ROLES } from "./terminology.mjs";
import { getPrivateCapabilities, hasPrivateControlAccess } from "./private-access.mjs";
const USER_PERMISSIONS = ["state:read", "state:write", "count:write", "obs_preset:read", "obs_preset:write", "stream_session:read", "stream_session:write"];
const ADMIN_PERMISSIONS = [...USER_PERMISSIONS, "equipment:write", "marketplace:read", "marketplace:write", "marketplace:review", "analytics:read", "events:read", "moderation:read", "moderation:write", "ops:read", "metrics:read", "backup:export", "role:manage"];
function key() { return crypto.createHash("sha256").update(getConfig().sessionSecret).digest(); }
function sign(body) { return crypto.createHmac("sha256", key()).update(body).digest("base64url"); }
function equal(a, b) { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
export function serializeUser(user) { const role = user?.role === USER_ROLES.ADMIN ? USER_ROLES.ADMIN : USER_ROLES.USER; return { id: String(user?._id ?? ""), username: String(user?.username ?? ""), role, active: user?.active !== false, privateControl: hasPrivateControlAccess(user), privateCapabilities: getPrivateCapabilities(user), permissions: role === USER_ROLES.ADMIN ? [...ADMIN_PERMISSIONS] : [...USER_PERMISSIONS], createdAt: user?.createdAt ?? null, updatedAt: user?.updatedAt ?? null }; }
export function createSessionToken(user) { const c = getConfig(); const now = Math.floor(Date.now() / 1000); const body = Buffer.from(JSON.stringify({ sub: user.username, sv: Number(user.sessionVersion || 0), se: user.sessionEpoch || "", iat: now, exp: now + c.sessionTtlSeconds }), "utf8").toString("base64url"); return `${body}.${sign(body)}`; }
export function verifySessionToken(token) { const [body, signature, extra] = String(token ?? "").split("."); if (!body || !signature || extra || !equal(signature, sign(body))) return null; try { const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")); return p?.sub && Number.isInteger(p.sv) && p.sv >= 0 && p.exp >= Math.floor(Date.now() / 1000) ? p : null; } catch { return null; } }
export function getBearerToken(req) { const match = String(req.headers?.authorization ?? "").trim().match(/^Bearer\s+(.+)$/i); return match?.[1]?.trim() || ""; }
