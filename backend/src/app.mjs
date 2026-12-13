import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAuthenticationService } from "./modules/auth/service.mjs";
import { createSessionCodec, serializeUser } from "./modules/auth/sessions.mjs";
import { canonicalGame } from "./modules/read/read-model.mjs";

// Dependencies are supplied explicitly so the rebuilt HTTP application can be
// exercised without connecting to, or writing to, the existing database.
export function createApp({ users, readModel, counters, adminCatalog, catalogImport, catalogBulk, roster, assets, management, accounts, backup, operations, publicService, sessionSecret, sessionTtlSeconds = 28800, bodyLimit = "2mb", staticRoot = "", complete = false, readiness, trustProxy = false }) {
  const app = express();
  const sessions = createSessionCodec({ secret: sessionSecret, ttlSeconds: sessionTtlSeconds });
  const auth = createAuthenticationService({ users, issueSession: sessions.issue, serializeUser });
  app.disable("x-powered-by");
  if (trustProxy) app.set("trust proxy", trustProxy);
  app.use("/api", (_req, res, next) => { res.set("cache-control", "no-store"); next(); });

  async function resolveUser(req) {
    const match = String(req.headers.authorization || "").trim().match(/^Bearer\s+(.+)$/i);
    const session = sessions.verify(match?.[1]);
    if (!session) return null;
    const user = await users.findByUsername(session.sub);
    return user && user.active !== false && Number(user.sessionVersion || 0) === session.sv && (user.sessionEpoch || "") === (session.se || "") ? user : null;
  }

  async function requireUser(req, res, next) {
    try {
      req.user = await resolveUser(req);
      if (!req.user) return res.status(401).json({ error: "authentication required" });
      next();
    } catch (error) { next(error); }
  }


  const normalJson = express.json({ limit: bodyLimit });
  const authJson = express.json({ limit: "16kb" });
  const restoreJson = express.json({ limit: "50mb" });
  app.use("/api", (req, res, next) => {
    const route = req.path.toLowerCase().replace(/\/$/, "");
    if (req.method === "POST" && ["/auth/login", "/auth/register"].includes(route)) return authJson(req, res, next);
    if (req.method === "POST" && ["/admin/ops/backup/restore", "/admin/ops/backup/preview-restore"].includes(route)) {
      return requireUser(req, res, (error) => {
        if (error) return next(error);
        if (!serializeUser(req.user).privateCapabilities.operations) return res.status(403).json({ error: "permission denied" });
        return restoreJson(req, res, next);
      });
    }
    return normalJson(req, res, next);
  });

  const requireSettings = (req, res, next) => serializeUser(req.user).privateCapabilities.settings ? next() : res.status(403).json({ error: "permission denied" });
  if (catalogBulk) app.patch("/api/settings/characters/reorder", requireUser, requireSettings, async (req, res, next) => {
    try { res.json(await catalogBulk.reorder(req.body || {})); } catch (error) { next(error); }
  });

  app.get("/health", (_req, res) => res.json({ ok: true, implementation: "rebuild", complete: Boolean(complete) }));
  app.get("/ready", async (_req, res) => {
    try { if (readiness) await readiness(); res.json({ ok: true }); }
    catch { res.status(503).json({ ok: false }); }
  });
  app.post("/api/auth/login", async (req, res, next) => {
    try { res.json(await auth.login(req.body || {})); } catch (error) { next(error); }
  });
  app.post("/api/auth/register", async (req, res, next) => {
    if (!accounts) return res.status(503).json({ error: "registration unavailable" });
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    if (username.toLowerCase() === "hxrmtgenter") return res.status(409).json({ error: "username unavailable" });
    try { res.status(201).json(await accounts.create({ username, password: req.body?.password, role: "user" })); } catch (error) { next(error); }
  });
  app.get("/api/auth/session", requireUser, (req, res) => res.json({ user: serializeUser(req.user) }));
  app.post("/api/auth/logout", requireUser, async (req, res, next) => {
    try { await users.revokeSessions(req.user.username); res.status(204).end(); } catch (error) { next(error); }
  });
  if (adminCatalog) {
    const requireSettings = (req, res, next) => serializeUser(req.user).privateCapabilities.settings ? next() : res.status(403).json({ error: "permission denied" });
    app.get("/api/settings/characters", requireUser, requireSettings, async (req, res, next) => {
      try {
        res.json(await adminCatalog.list(req.query));
      } catch (error) { next(error); }
    });
    app.post("/api/settings/characters", requireUser, requireSettings, async (req, res, next) => {
      try { res.status(201).json({ item: await adminCatalog.create(req.body || {}) }); } catch (error) { next(error); }
    });
    app.patch("/api/settings/characters/:id", requireUser, requireSettings, async (req, res, next) => {
      try { res.json({ item: await adminCatalog.update(req.params.id, req.body || {}) }); } catch (error) { next(error); }
    });
  }
  if (catalogImport) {
    const requireSettings = (req, res, next) => serializeUser(req.user).privateCapabilities.settings ? next() : res.status(403).json({ error: "permission denied" });
    app.post("/api/settings/characters/import/preview", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogImport.preview(req.body)); } catch (error) { next(error); }
    });
    app.post("/api/settings/characters/import/apply", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogImport.apply(req.body)); } catch (error) { next(error); }
    });
  }
  if (catalogBulk) {
    app.post("/api/settings/characters/bulk/preview", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogBulk.preview(req.body)); } catch (error) { next(error); }
    });
    app.post("/api/settings/characters/bulk/apply", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogBulk.apply(req.body)); } catch (error) { next(error); }
    });
    const requireCatalog = (req, res, next) => serializeUser(req.user).privateCapabilities.catalog ? next() : res.status(403).json({ error: "permission denied" });
    app.post("/api/admin/equipment-links/bulk/preview", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await catalogBulk.preview(req.body)); } catch (error) { next(error); }
    });
    app.post("/api/admin/equipment-links/bulk/apply", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await catalogBulk.apply(req.body)); } catch (error) { next(error); }
    });
  }
  if (management) {
    const requireCapability = (name) => (req, res, next) => serializeUser(req.user).privateCapabilities[name] ? next() : res.status(403).json({ error: "permission denied" });
    app.get("/api/admin/analytics/summary", requireUser, requireCapability("analytics"), async (req, res, next) => {
      try { res.json(await management.summary(req.query)); } catch (error) { next(error); }
    });
    app.get("/api/admin/ops/health", requireUser, requireCapability("operations"), async (_req, res, next) => {
      try { res.json(await management.health()); } catch (error) { next(error); }
    });
  }
  if (accounts) {
    const requireControl = (req, res, next) => serializeUser(req.user).privateCapabilities.control ? next() : res.status(403).json({ error: "permission denied" });
    app.get("/api/admin/users", requireUser, requireControl, async (_req, res, next) => {
      try { res.json(await accounts.list()); } catch (error) { next(error); }
    });
    app.post("/api/admin/users", requireUser, requireControl, async (req, res, next) => {
      try { res.status(201).json(await accounts.create(req.body)); } catch (error) { next(error); }
    });
    app.get("/api/admin/moderation/owners", requireUser, requireControl, async (_req, res, next) => {
      try { const result = await accounts.list(); res.json({ owners: result.users.map((user) => ({ ...user, status: user.active ? "active" : "suspended", moderationNote: "" })) }); } catch (error) { next(error); }
    });
    app.patch("/api/admin/moderation/owners/:username", requireUser, requireControl, async (req, res, next) => {
      try { res.json(await accounts.update(req.user.username, req.params.username, req.body)); } catch (error) { next(error); }
    });
    app.post("/api/admin/users/:username/password", requireUser, requireControl, async (req, res, next) => {
      try { res.json(await accounts.resetPassword(req.user.username, req.params.username, req.body)); } catch (error) { next(error); }
    });
  }
  if (backup) {
    const requireOperations = (req, res, next) => serializeUser(req.user).privateCapabilities.operations ? next() : res.status(403).json({ error: "permission denied" });
    if (operations) {
      app.get("/api/admin/ops/records", requireUser, requireOperations, async (_req, res) => res.json(await operations.report()));
      app.get("/api/admin/ops/archive", requireUser, requireOperations, async (req, res) => {
        if (!["storage","combined"].includes(req.query.scope)) return res.sendStatus(400);
        await operations.archive(res, req.query.scope === "combined" ? await backup.exportRecords() : null);
      });
    }
    app.get("/api/admin/ops/backup", requireUser, requireOperations, async (_req, res, next) => {
      try { res.json(await backup.exportRecords()); } catch (error) { next(error); }
    });
    app.post("/api/admin/ops/backup/preview-restore", requireUser, requireOperations, async (req, res, next) => {
      try { res.json(await backup.previewRestore(req.body?.backup)); } catch (error) { next(error); }
    });
    app.post("/api/admin/ops/backup/restore", requireUser, requireOperations, async (req, res, next) => {
      try { res.json(await backup.restoreRecords(req.body?.backup, req.body?.confirmation)); } catch (error) { next(error); }
    });
  }
  if (publicService) {
    app.get("/api/public/stats", async (_req, res, next) => {
      try { res.json(await publicService.stats()); } catch (error) { next(error); }
    });
    app.get("/api/public/profiles/:owner/:game", async (req, res, next) => {
      try { res.json(await publicService.profile(req.params.owner, req.params.game)); } catch (error) { next(error); }
    });
  }
  if (roster) {
    const requireSettings = (req, res, next) => serializeUser(req.user).privateCapabilities.settings ? next() : res.status(403).json({ error: "permission denied" });
    app.get("/api/settings/roster", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await roster.get(req.query.game || req.headers["x-game"] || "zzz")); } catch (error) { next(error); }
    });
    app.patch("/api/settings/roster/:game", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await roster.saveSettings(req.params.game, req.body || {}, req.user.username)); } catch (error) { next(error); }
    });
    const requireCatalog = (req, res, next) => serializeUser(req.user).privateCapabilities.catalog ? next() : res.status(403).json({ error: "permission denied" });
    app.get("/api/admin/roster", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await roster.get(req.query.game || req.headers["x-game"] || "zzz")); } catch (error) { next(error); }
    });
    app.patch("/api/admin/roster-assets/selection/:game", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await roster.replace(req.params.game, req.body?.selected, req.user.username, req.body?.expectedRevision)); } catch (error) { next(error); }
    });
  }
  if (assets) {
    const cleanupSignature = (username, game, path) => createHmac("sha256", sessionSecret).update(JSON.stringify(["settings-upload-cleanup", username, game, path])).digest("base64url");
    app.get("/api/settings/assets", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await assets.scan(req.query.game || "gi")); } catch (error) { next(error); }
    });
    app.post("/api/settings/assets/upload", requireUser, requireSettings, async (req, res, next) => {
      try {
        if (req.body?.kind !== "weapon") return res.status(400).json({ error: "weapon images only" });
        const game = canonicalGame(req.query.game || "gi");
        const uploaded = await assets.upload(game, req.body);
        res.status(201).json({ ...uploaded, cleanupToken: cleanupSignature(req.user.username, game, uploaded.storagePath) });
      } catch (error) { next(error); }
    });
    app.delete("/api/settings/assets", requireUser, requireSettings, async (req, res, next) => {
      try {
        const game = canonicalGame(req.query.game || "gi");
        const storagePath = req.body?.storagePath;
        const supplied = Buffer.from(String(req.body?.cleanupToken || ""));
        const expected = Buffer.from(cleanupSignature(req.user.username, game, storagePath));
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return res.status(403).json({ error: "cleanup requires a receipt for a new Settings upload" });
        res.json(await assets.remove(game, storagePath));
      } catch (error) { next(error); }
    });
    const requireCatalog = (req, res, next) => serializeUser(req.user).privateCapabilities.catalog ? next() : res.status(403).json({ error: "permission denied" });
    app.get("/api/admin/assets", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await assets.scan(req.query.game || req.headers["x-game"] || "zzz")); } catch (error) { next(error); }
    });
    app.post("/api/admin/roster-assets/upload", requireUser, requireCatalog, async (req, res, next) => {
      try { res.status(201).json(await assets.upload(req.headers["x-game"] || req.query.game || "zzz", req.body || {})); } catch (error) { next(error); }
    });
    app.put("/api/admin/assets/replace", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await assets.replace(req.headers["x-game"] || req.query.game || "zzz", req.body || {})); } catch (error) { next(error); }
    });
    app.delete("/api/admin/assets", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await assets.remove(req.headers["x-game"] || req.query.game || "zzz", req.body?.storagePath)); } catch (error) { next(error); }
    });
    app.patch("/api/admin/roster-assets/:id", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json({ item: await assets.assign(req.params.id, req.headers["x-game"] || req.query.game || "zzz", req.body || {}) }); } catch (error) { next(error); }
    });
  }
  if (readModel) {
    app.get("/api/characters", async (req, res, next) => {
      try { res.json(await readModel.catalog(req.query.game || req.headers["x-game"] || "zzz", req.query.poolType)); } catch (error) { next(error); }
    });
    app.get("/api/state", async (req, res, next) => {
      try {
        const user = await resolveUser(req);
        const requestedOwner = String(req.headers["x-owner"] || req.query.owner || "").trim();
        if (!user && !(req.headers["x-view"] === "obs" && requestedOwner)) return res.status(401).json({ error: "authentication required" });
        const owner = user || await users.findByUsername(requestedOwner);
        if (!owner || owner.active === false) return res.status(404).json({ error: "profile not found" });
        const game = canonicalGame(req.headers["x-game"] || req.query.game) || "zzz";
        const counterId = String(req.query.counterId || "default");
        res.json(await readModel.state({ owner, game, counterId, authenticated: Boolean(user) }));
      } catch (error) { next(error); }
    });
  }
  if (counters) {
    if (roster) app.patch("/api/main", requireUser, async (req, res, next) => {
      try {
        const game = canonicalGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz";
        const counterId = String(req.body?.counterId || "default");
        let pool = null;
        if (req.body?.selected !== undefined) {
          if (!Array.isArray(req.body.selected)) return res.status(400).json({ error: "invalid roster selection" });
          if (!serializeUser(req.user).privateCapabilities.settings) return res.status(403).json({ error: "permission denied" });
          if (!Number.isSafeInteger(req.body.expectedPoolRevision) || req.body.expectedPoolRevision < 0) return res.status(400).json({ error: "expectedPoolRevision is required" });
          pool = await roster.replace(game, req.body.selected, req.user.username, req.body?.expectedPoolRevision);
        }
        const score = req.body?.scores !== undefined
          ? await counters.patchMain({ userId: req.user._id, game, counterId, scores: req.body.scores })
          : await counters.getOrCreate({ userId: req.user._id, game, counterId });
        res.json({ ok: true, revision: score.revision, updatedAt: score.updatedAt, poolRevision: pool?.revision ?? null, poolUpdatedAt: pool?.updatedAt ?? null });
      } catch (error) { next(error); }
    });
    app.post("/api/counters/reset", requireUser, async (req, res, next) => {
      try {
        if (req.body?.owner && String(req.body.owner).toLowerCase() !== req.user.username.toLowerCase()) return res.status(409).json({ error: "account changed; retry from the correct account" });
        const game = canonicalGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz";
        const score = await counters.reset({ userId: req.user._id, game, counterId: String(req.body?.counterId || "default"), scope: req.body?.scope, keys: req.body?.keys, expectedRevision: req.body?.expectedRevision, clientMutationId: req.body?.clientMutationId });
        res.json({ ok: true, revision: score.revision, updatedAt: score.updatedAt });
      } catch (error) { next(error); }
    });
    app.post("/api/counters/mutate", requireUser, async (req, res, next) => {
      try {
        if (req.body?.owner && String(req.body.owner).toLowerCase() !== req.user.username.toLowerCase()) return res.status(409).json({ error: "account changed; retry from the correct account" });
        const game = canonicalGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz";
        const score = await counters.mutate({ userId: req.user._id, game, counterId: String(req.body?.counterId || "default"), key: req.body?.key, slug: req.body?.slug, entityType: req.body?.entityType, delta: req.body?.delta, clientMutationId: req.body?.clientMutationId });
        res.json({ ok: true, applied: true, revision: score.revision, updatedAt: score.updatedAt });
      } catch (error) { next(error); }
    });
  }
  if (staticRoot) {
    app.use(express.static(staticRoot, { setHeaders(response, filePath) {
      if (/\.html?$/i.test(filePath)) response.set("cache-control", "no-cache");
      else if (/[/\\]assets[/\\].+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/i.test(filePath)) response.set("cache-control", "public, max-age=31536000, immutable");
    } }));
  }
  app.use("/api", (_req, res) => res.status(404).json({ error: "endpoint not implemented in rebuild" }));
  if (staticRoot) app.get(/^(?!\/api|\/health|\/ready).*/, (req, res) => {
    if (/\.[^/]+$/.test(req.path)) return res.status(404).end();
    res.sendFile(`${staticRoot.replace(/[\\/]$/, "")}/index.html`);
  });
  app.use((error, req, res, _next) => {
    const status = Number(error.status) || 500;
    if (status >= 500) {
      const code = error.code ?? error.codeName ?? "unknown";
      console.error(`[rebuild] ${req.method} ${req.path} failed (${error.name || "Error"}; code=${code})`);
      if (process.env.NODE_ENV !== "production" && error.stack) console.error(error.stack);
    }
    res.status(status).json({ error: status >= 500 ? "internal server error" : error.message });
  });
  return app;
}
