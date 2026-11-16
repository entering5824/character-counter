import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { ZodError } from "zod";
import { ALLOWED_COLLECTIONS, getConfig } from "./config.mjs";
import { closeDB, ensureIndexes, getClient, getDB } from "./db.mjs";
import { getBearerToken, serializeUser, verifySessionToken } from "./auth.mjs";
import { hasPrivateCapability, PRIVATE_CAPABILITIES } from "./private-access.mjs";
import { createUsersRepository } from "./repositories/users.repository.mjs";
import { createCharactersRepository } from "./repositories/characters.repository.mjs";
import { createScoresRepository } from "./repositories/scores.repository.mjs";
import { createAuthService } from "./services/auth.service.mjs";
import { createCharactersService } from "./services/characters.service.mjs";
import { createScoresService } from "./services/scores.service.mjs";
import { createRollPoolsService } from "./services/roll-pools.service.mjs";
import { createV3AssetsService } from "./services/v3-assets.service.mjs";
import { normalizeGame } from "./utils/slug.mjs";
import { registerAuthRoutes } from "./routes/auth.routes.mjs";
import { registerCatalogRoutes } from "./routes/catalog.routes.mjs";
import { registerStateRoutes } from "./routes/state.routes.mjs";
import { registerPublicRoutes } from "./routes/public.routes.mjs";
import { registerAdminRoutes } from "./routes/admin.routes.mjs";

const config = getConfig();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "../dist");
const INDEX_HTML = path.join(DIST_DIR, "index.html");
const HASHED_ASSET_RE = /\/assets\/.+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/i;
const IMAGE_ASSET_RE = /\.(png|jpe?g|webp|avif|svg|gif)$/i;

function setStaticCacheHeaders(res, filePath) {
  const normalizedPath = filePath.replace(/\\/g, "/");
  if (normalizedPath.endsWith("/sw.js") || normalizedPath.endsWith("/index.html")) {
    res.setHeader("cache-control", "no-cache");
    return;
  }
  if (HASHED_ASSET_RE.test(normalizedPath)) {
    res.setHeader("cache-control", "public, max-age=31536000, immutable");
    return;
  }
  if (IMAGE_ASSET_RE.test(normalizedPath)) {
    res.setHeader("cache-control", "public, max-age=0, must-revalidate");
  }
}

function asyncRoute(handler) { return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next); }
function fail(status, message, details) { const error = new Error(message); error.status = status; if (details !== undefined) error.details = details; throw error; }
function createRateLimiter({ windowMs, limit }) {
  const entries = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [storedKey, storedEntry] of entries) if (storedEntry.resetAt <= now) entries.delete(storedKey);
    const key = `${req.ip}:${req.path}`;
    const entry = entries.get(key);
    if (!entry || entry.resetAt <= now) {
      if (entries.size >= 10_000) return res.status(429).json({ error: "too many requests", requestId: req.requestId });
      entries.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= limit) {
      res.setHeader("retry-after", Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ error: "too many requests", requestId: req.requestId });
    }
    entry.count += 1;
    return next();
  };
}
function gameFrom(req) { return normalizeGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz"; }
function queryDate(value, endOfDay = false) { if (!value) return null; const date = new Date(`${String(value)}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`); if (Number.isNaN(date.getTime())) fail(400, "invalid date filter"); return date; }
const scoreTotalExpression = {
  $add: [
    { $sum: { $map: { input: { $objectToArray: { $ifNull: ["$characterScores", {}] } }, as: "item", in: { $toDouble: "$$item.v" } } } },
    { $sum: { $map: { input: { $objectToArray: { $ifNull: ["$equipmentScores", {}] } }, as: "item", in: { $toDouble: "$$item.v" } } } },
    { $toDouble: { $ifNull: ["$summary.win", 0] } },
    { $toDouble: { $ifNull: ["$summary.lose", 0] } },
    { $toDouble: { $ifNull: ["$summary.x2", 0] } },
    { $toDouble: { $ifNull: ["$summary.x3", 0] } },
  ],
};

async function createRuntime() {
  const db = await getDB();
  const collectionNames = (await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name);
  const missing = ["users", "characters", "scores"].filter((name) => !collectionNames.includes(name));
  if (missing.length) throw new Error(`Missing required collections: ${missing.join(", ")}`);
  const unexpected = collectionNames.filter((name) => !ALLOWED_COLLECTIONS.includes(name) && !name.startsWith("system."));
  if (unexpected.length) console.warn(`[backend] Ignoring additional collections in ${config.databaseName}: ${unexpected.join(", ")}`);
  await ensureIndexes(db);
  const usersRepository = createUsersRepository(db);
  const charactersRepository = createCharactersRepository(db, await getClient());
  const scoresRepository = createScoresRepository(db);
  const rollPoolsService = createRollPoolsService(charactersRepository);
  const charactersService = createCharactersService(charactersRepository, { scoresRepository, rollPoolsService });
  return {
    db,
    usersRepository,
    charactersRepository,
    scoresRepository,
    authService: createAuthService(usersRepository),
    charactersService,
    assetsService: createV3AssetsService({ config, charactersService, charactersRepository }),
    scoresService: createScoresService(scoresRepository, charactersRepository),
    rollPoolsService,
  };
}

const runtime = await createRuntime();
const app = express();
const authRateLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 });
const registerRateLimit = createRateLimiter({ windowMs: 60 * 60 * 1000, limit: 5 });
const publicStatsRateLimit = createRateLimiter({ windowMs: 60 * 1000, limit: 30 });
app.disable("x-powered-by");
app.use((req, res, next) => { req.requestId = `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 10)}`; res.setHeader("x-request-id", req.requestId); if (req.path.startsWith("/api/")) res.setHeader("cache-control", "no-store"); next(); });
app.use(express.json({ limit: config.requestBodyLimit }));
app.use(asyncRoute(async (req, _res, next) => { req.user = null; const token = verifySessionToken(getBearerToken(req)); if (token?.sub) { const user = await runtime.usersRepository.findByUsername(token.sub, { password: 0 }); if (user?.active !== false && Number(user.sessionVersion || 0) === token.sv) req.user = serializeUser(user); } next(); }));
const requireUser = (req, _res, next) => req.user ? next() : next(Object.assign(new Error("authentication required"), { status: 401 }));
const requirePrivateCapability = (capability = PRIVATE_CAPABILITIES.CONTROL) => (req, _res, next) => !req.user
  ? next(Object.assign(new Error("authentication required"), { status: 401 }))
  : hasPrivateCapability(req.user, capability)
    ? next()
    : next(Object.assign(new Error("permission denied"), { status: 403 }));

app.get("/health", (_req, res) => res.json({ ok: true }));

registerAuthRoutes({ app, runtime, asyncRoute, requireUser, authRateLimit, registerRateLimit });
registerCatalogRoutes({ app, runtime, asyncRoute, requirePrivateCapability, gameFrom });
registerStateRoutes({ app, runtime, asyncRoute, requireUser, gameFrom, fail });
registerPublicRoutes({ app, runtime, asyncRoute, publicStatsRateLimit, fail, scoreTotalExpression });
registerAdminRoutes({ app, runtime, asyncRoute, requirePrivateCapability, serializeUser, fail, queryDate, scoreTotalExpression });
app.use("/api", (req, res) => res.status(404).json({ error: "endpoint not found", path: req.originalUrl }));
app.use(express.static(DIST_DIR, { setHeaders: setStaticCacheHeaders }));
app.get(/^(?!\/api|\/health).*/, (req, res) => path.extname(req.path) ? res.status(404).end() : res.sendFile(INDEX_HTML));
app.use((error, req, res, _next) => { if (res.headersSent) return; if (error instanceof ZodError) return res.status(400).json({ error: "validation failed", issues: error.issues, requestId: req.requestId }); if (error?.code === 11000) return res.status(409).json({ error: "duplicate value", fields: error.keyValue || null, requestId: req.requestId }); const status = Number(error?.status) || 500; if (status >= 500) console.error(`[backend] ${req.requestId}`, error); res.status(status).json({ error: error?.message || "internal server error", ...(error?.details !== undefined ? { details: error.details, ...(error.details || {}) } : {}), requestId: req.requestId }); });

const server = app.listen(config.port, () => { console.log(`[backend] database=${config.databaseName}`); console.log(`[backend] listening=http://localhost:${config.port}`); });
let closing = false;
async function shutdown(signal) { if (closing) return; closing = true; console.log(`[backend] ${signal} received; shutting down.`); server.close(async () => { await closeDB(); process.exit(0); }); setTimeout(() => process.exit(1), 10000).unref(); }
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
