import crypto from "node:crypto";

const TOKEN_TTL_SECONDS = Number(process.env.SESSION_TTL_SECONDS || 7 * 24 * 60 * 60);
const configuredSessionSecret = process.env.SESSION_SECRET || process.env.JWT_SECRET;
if (process.env.NODE_ENV === "production" && !configuredSessionSecret) {
  throw new Error("SESSION_SECRET is required in production");
}
const SESSION_SECRET = configuredSessionSecret || "character-counter-dev-session-secret-change-me";
const PASSWORD_PREFIX = "scrypt";
const SCRYPT_KEY_LENGTH = 64;

function base64UrlEncode(value) {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value) {
  return Buffer.from(String(value), "base64url").toString("utf8");
}

function sign(data) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(data).digest("base64url");
}

function safeEqualString(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function createSessionToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: String(user?.username ?? ""),
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token) {
  const [body, signature, extra] = String(token ?? "").split(".");
  if (!body || !signature || extra) return null;
  if (!safeEqualString(signature, sign(body))) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(body));
    const username = String(payload?.sub ?? "").trim();
    const exp = Number(payload?.exp ?? 0);
    if (!username || !Number.isFinite(exp)) return null;
    if (exp < Math.floor(Date.now() / 1000)) return null;
    return { username };
  } catch {
    return null;
  }
}

export function getBearerToken(req) {
  const authHeader = String(req?.headers?.authorization ?? "").trim();
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (bearerMatch?.[1]) return bearerMatch[1].trim();

  const cookieHeader = String(req?.headers?.cookie ?? "");
  const cookieToken = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("cc_session="));
  return cookieToken ? decodeURIComponent(cookieToken.slice("cc_session=".length)) : "";
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("base64url");
  const hash = crypto.scryptSync(String(password), salt, SCRYPT_KEY_LENGTH).toString("base64url");
  return `${PASSWORD_PREFIX}$${salt}$${hash}`;
}

export function isPasswordHash(value) {
  return String(value ?? "").startsWith(`${PASSWORD_PREFIX}$`);
}

export function verifyPassword(password, storedHash) {
  const parts = String(storedHash ?? "").split("$");
  if (parts.length !== 3 || parts[0] !== PASSWORD_PREFIX) return false;
  const [, salt, expectedHash] = parts;
  if (!salt || !expectedHash) return false;

  const actualHash = crypto.scryptSync(String(password), salt, SCRYPT_KEY_LENGTH).toString("base64url");
  return safeEqualString(actualHash, expectedHash);
}
