import crypto from "node:crypto";

const configuredSessionSecret = String(process.env.SESSION_SECRET ?? "").trim();
const persistentSecretMaterial = configuredSessionSecret
  || String(process.env.MONGODB_URI ?? "").trim()
  || "character-counter-local-development-session-key";
const sessionKey = crypto.createHash("sha256").update(persistentSecretMaterial).digest("hex");

if (!configuredSessionSecret) {
  console.warn("[auth] SESSION_SECRET is not set; using a persistent environment-derived key.");
}

function base64UrlEncode(value) {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value) {
  return Buffer.from(String(value), "base64url").toString("utf8");
}

function sign(data) {
  return crypto.createHmac("sha256", sessionKey).update(data).digest("base64url");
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
    if (!username) return null;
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
