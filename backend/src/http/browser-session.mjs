import { randomBytes } from "node:crypto";

// An opaque selector identifies a tab's cookie. Neither part authenticates a
// request alone. In particular, anonymous OBS requests must stay anonymous.
const selectorPattern = /^cc_[a-f0-9]{32}$/;
const maxSessions = 8;

function options(req) {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(req.hostname);
  return { secure: req.secure || !local, httpOnly: true, sameSite: "strict", path: "/" };
}

function prefix(req) {
  return options(req).secure ? "__Host-" : "";
}

function browserCookies(req) {
  const start = prefix(req);
  const cookies = new Map();
  for (const part of (req.headers.cookie || "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name.startsWith(start) && selectorPattern.test(name.slice(start.length))) cookies.set(name, value);
  }
  return cookies;
}

export function browserSelector(req) {
  const mode = req.get("X-Session-Mode");
  return mode === "browser" || mode === "remember" ? "cc_" + randomBytes(16).toString("hex") : undefined;
}

export function sendSession(req, res, result, ttlSeconds, token) {
  if (!token) return res.json(result);
  const mode = req.get("X-Session-Mode");
  const existing = [...browserCookies(req).keys()];
  for (const name of existing.slice(0, Math.max(0, existing.length - maxSessions + 1))) {
    res.clearCookie(name, options(req));
  }
  res.cookie(prefix(req) + token, result.token, {
    ...options(req), ...(mode === "remember" && { maxAge: ttlSeconds * 1000 }),
  });
  return res.json({ user: result.user, token });
}

function bearer(req) {
  return String(req.headers.authorization || "").trim().match(/^Bearer\s+(.+)$/i)?.[1];
}

export function verifySession(req, sessions) {
  const token = bearer(req);
  if (!selectorPattern.test(token)) return sessions.verify(token);
  const site = req.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return undefined;
  return sessions.verify(browserCookies(req).get(prefix(req) + token), token);
}

export function clearBrowserSession(req, res) {
  const token = bearer(req);
  if (selectorPattern.test(token)) res.clearCookie(prefix(req) + token, options(req));
}
