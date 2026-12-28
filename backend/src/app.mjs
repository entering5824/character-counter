import { registerMeasurements } from "./http/measurements.mjs";
import { sendSession, browserSelector, verifySession, clearBrowserSession } from "./http/browser-session.mjs";
import { reportServerError } from "./telemetry.mjs";
import { registerPublicPages } from "./http/public-pages.mjs";
import express from "express";
import { registerCatalogRoutes } from "./http/catalog-routes.mjs";
import { registerManagementRoutes } from "./http/management-routes.mjs";
import { registerRosterRoutes } from "./http/roster-routes.mjs";
import { registerCountersRoutes } from "./http/counters-routes.mjs";
import { createAuthenticationService } from "./modules/auth/service.mjs";
import { createSessionCodec, serializeUser } from "./modules/auth/sessions.mjs";
import { createRegistrationGuard } from "./modules/auth/registration-guard.mjs";
import { passwordGuard } from "./modules/auth/password-guard.mjs";
import { createLoginGuard } from "./modules/auth/login-guard.mjs";

// Dependencies are supplied explicitly so the rebuilt HTTP application can be
// exercised without connecting to, or writing to, the existing database.
export function createApp({
  users,
  readModel = undefined,
  counters = undefined,
  obsStream = undefined,
  personalData = undefined,
  adminCatalog = undefined,
  catalogImport = undefined,
  catalogBulk = undefined,
  roster = undefined,
  assets = undefined,
  management = undefined,
  accounts = undefined,
  backup = undefined,
  operations = undefined,
  publicService = undefined,
  sessionSecret,
  sessionTtlSeconds = 28800,
  bodyLimit = "2mb",
  staticRoot = "",
  complete = false,
  measurements = false,
  readiness = undefined,
  trustProxy = /** @type {boolean | number | string} */ (false),
  tlsEdgeHost = "",
  registration = /** @type {any} */ ({}),
  securityStore = undefined,
}) {
  const app = express();
  const sessions = createSessionCodec({ secret: sessionSecret, ttlSeconds: sessionTtlSeconds });
  const auth = createAuthenticationService({ users, issueSession: sessions.issue, serializeUser });
  const registrationGuard = createRegistrationGuard({ ...registration, store: securityStore || registration.store });
  const loginGuard = securityStore ? createLoginGuard({ ...registration, store: securityStore }) : (_req, res) => res.status(503).json({ error: "login temporarily unavailable" });
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
    // Render terminates TLS upstream. Keep the edge exception specific to HSTS.
    if (req.secure || (tlsEdgeHost && req.get("host")?.toLowerCase() === tlsEdgeHost)) {
      res.set("Strict-Transport-Security", "max-age=86400");
    }
    const overlay = /^\/(?:en\/)?obs(?:\/|$)/.test(req.path);
    const policy = [
      "script-src 'self' https://challenges.cloudflare.com",
      "frame-src 'self' https://challenges.cloudflare.com",
      "object-src 'none'", "base-uri 'self'", "form-action 'self'",
    ];
    if (!overlay) {
      res.set("X-Frame-Options", "SAMEORIGIN");
      policy.push("frame-ancestors 'self'");
    }
    res.set("Content-Security-Policy", policy.join("; "));
    next();
  });
  if (trustProxy) app.set("trust proxy", trustProxy);
  app.use("/api", (_req, res, next) => { res.set("cache-control", "no-store"); next(); });

  async function resolveUser(req) {
    const session = verifySession(req, sessions);
    if (!session) return null;
    const user = await users.findByUsername(session.sub);
    if (!user || user.active === false || Number(user.sessionVersion || 0) !== session.sv || (user.sessionEpoch || "") !== (session.se || "")) return null;
    if (users.recordActivity && !await users.recordActivity(user)) return null;
    return user;
  }

  async function requireUser(req, res, next) {
    try {
      req.user = await resolveUser(req);
      if (!req.user) return res.status(401).json({ error: "authentication required" });
      next();
    } catch (error) { next(error); }
  }


  const measurementJson = express.json({ limit: "128b" });
  const normalJson = express.json({ limit: bodyLimit });
  const authJson = express.json({ limit: "16kb" });
  const restoreJson = express.json({ limit: "50mb" });
  app.use("/api", (req, res, next) => {
    const route = req.path.toLowerCase().replace(/\/$/, "");
    if (route === "/measurements") return measurementJson(req, res, next);
    if (req.method === "POST" && (["/auth/login", "/auth/register"].includes(route) || route.startsWith("/auth/password/"))) return authJson(req, res, next);
    if (req.method === "POST" && ["/admin/ops/backup/restore", "/admin/ops/backup/preview-restore"].includes(route)) {
      return requireUser(req, res, (error) => {
        if (error) return next(error);
        if (!serializeUser(req.user).privateCapabilities.operations) return res.status(403).json({ error: "permission denied" });
        return restoreJson(req, res, next);
      });
    }
    return normalJson(req, res, next);
  });

  const requireCapability = (name) => (req, res, next) =>
    serializeUser(req.user).privateCapabilities[name]
      ? next()
      : res.status(403).json({ error: "permission denied" });
  if (measurements) registerMeasurements(app, requireUser, requireCapability);
  const requireSettings = requireCapability("settings");
  if (catalogBulk) app.patch("/api/settings/characters/reorder", requireUser, requireSettings, async (req, res, next) => {
    try { res.json(await catalogBulk.reorder(req.body || {})); } catch (error) { next(error); }
  });

  let windowStart = Date.now();
  let failures = 0;
  let degradedUntil = 0;
  app.use("/api", (_req, res, next) => {
    res.once("finish", () => {
      if (res.statusCode < 500) return;
      const now = Date.now();
      if (now - windowStart >= 60000) { windowStart = now; failures = 0; }
      if (++failures >= 5) degradedUntil = now + 65 * 60000;
    });
    next();
  });
  app.get("/status", (_req, res) => {
    const obs = !obsStream?.degraded?.();
    const api = Date.now() >= degradedUntil;
    res.set("Cache-Control", "no-store").status(obs && api ? 200 : 503).json({ obs, api });
  });
  app.get("/health", (_req, res) => res.json({ ok: true, implementation: "rebuild", complete: Boolean(complete) }));
  app.get("/ready", async (_req, res) => {
    try { if (readiness) await readiness(); res.json({ ok: true }); }
    catch { res.status(503).json({ ok: false }); }
  });
  const authenticatedGuard = passwordGuard(securityStore, false);
  for (const action of ["change", "code", "recover"]) {
    const middleware = action === "recover" ? [] : [requireUser, (req, _res, next) => {
      req.body = { ...req.body, username: req.user.username };
      next();
    }];
    app.post("/api/auth/password/" + action, ...middleware, action === "recover" ? passwordGuard(securityStore, true) : authenticatedGuard, async (req, res, next) => {
      try {
        const result = await auth.updatePassword(action, req.user, req.body);
        if (action === "change") clearBrowserSession(req, res);
        res.set("Cache-Control", "no-store").json(result);
      } catch (error) { next(error); }
    });
  }
  app.post("/api/auth/login", loginGuard, async (req, res, next) => {
    const selector = browserSelector(req);
    let result;
    try {
      result = await auth.login(req.body || {}, selector);
    } catch (error) {
      if (error.status !== 401) await req.releaseLoginAttempt?.();
      return next(error);
    }
    await req.releaseLoginAttempt?.();
    sendSession(req, res, result, sessionTtlSeconds, selector);
  });
  app.post("/api/auth/register", (req, res, next) => accounts ? registrationGuard(req, res, next) : res.status(503).json({ error: "registration unavailable" }), async (req, res, next) => {
    if (!accounts) return res.status(503).json({ error: "registration unavailable" });
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    try {
      if (username.toLowerCase() === "hxrmtgenter") return res.status(409).json({ error: "username unavailable" });
      const result = await accounts.create({ username, password: req.body?.password, role: "user" });
      console.info(JSON.stringify({ event: "registration_security", reason: "created", time: new Date().toISOString() }));
      res.status(201).json(result);
    } catch (error) { next(error); } finally { req.releaseRegistrationSlot(); }
  });
  if (personalData) {
    app.get("/api/account/export", requireUser, async (req, res, next) => {
      try {
        const data = await personalData.exportData(req.user);
        res.attachment("character-counter.json").json(data);
      } catch (error) { next(error); }
    });
    app.delete("/api/account", requireUser, (req, res, next) => {
      if (req.body?.username !== req.user.username) return res.status(400).json({ error: "account mismatch" });
      return loginGuard(req, res, next);
    }, async (req, res, next) => {
      try {
        await personalData.remove(req.user, req.body);
        clearBrowserSession(req, res);
        res.status(204).end();
      } catch (error) { next(error); }
    });
  }
  app.get("/api/auth/session", requireUser, (req, res) => res.json({ user: serializeUser(req.user) }));
  app.post("/api/auth/logout", requireUser, async (req, res, next) => {
    try { await users.revokeSessions(req.user.username); clearBrowserSession(req, res); res.status(204).end(); } catch (error) { next(error); }
  });

  registerCatalogRoutes(app, { adminCatalog, catalogImport, catalogBulk, requireUser, requireSettings, requireCapability });
  registerManagementRoutes(app, { management, accounts, backup, operations, publicService, requireUser, requireCapability });
  registerRosterRoutes(app, { roster, assets, sessionSecret, requireUser, requireSettings, requireCapability });
  if (obsStream) app.get("/api/obs/events", (req, res, next) => obsStream.subscribe(req, res, users).catch(next));
  registerCountersRoutes(app, { readModel, counters, roster, users, resolveUser, requireUser });

  if (staticRoot) {
    const registrationClosed = complete && !(accounts && registration.enabled && registration.secret &&
      registration.hostnames?.length && (securityStore || registration.store));
    registerPublicPages(app, staticRoot, { measurements, publicService, registrationClosed });
    app.use(express.static(staticRoot, { index: false, setHeaders(response, filePath) {
      if (/\.html?$/i.test(filePath)) response.set("cache-control", "no-cache");
      else if (/[/\\]assets[/\\].+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/i.test(filePath)) response.set("cache-control", "public, max-age=31536000, immutable");
    } }));
  }
  app.use("/api", (_req, res) => res.status(404).json({ error: "endpoint not implemented in rebuild" }));

  app.use((error, req, res, _next) => {
    const status = Number(error.status) || 500;
    if (status >= 500) {
      reportServerError(error, { path: req.route?.path, method: req.method, status });
      const code = error.code ?? error.codeName ?? "unknown";
      console.error(`[rebuild] ${req.method} ${req.path} failed (${error.name || "Error"}; code=${code})`);
      if (process.env.NODE_ENV !== "production" && error.stack) console.error(error.stack);
    }
    res.status(status).json({ error: status >= 500 ? "internal server error" : error.message });
  });
  return app;
}
