import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { captureException, flushSentry, initSentry } from "./sentry.mjs";
import { assertProductionReadiness, getServerConfig } from "./config.mjs";
import { createHttpMetrics } from "./observability.mjs";
import { EVENTS_COLLECTION, closeDB, getDB } from "./db.mjs";
import {
  BACKUP_CONFIRM_PHRASE,
  buildBackupSnapshot,
  exportAuditEvents,
  getMigrationState,
  getOperationsHealth,
  markMigrationRun,
  restoreBackupSnapshot,
  validateBackupPayload,
} from "./ops.mjs";
import { getScopeFromRequest } from "./game-scope.mjs";
import {
  createEventLogger,
  createObsViewLogger,
  getScoreDeltas,
  haveSameSelection,
} from "./events.mjs";
import { getAnalyticsSummary } from "./analytics.mjs";
import {
  MAX_MARKETPLACE_PRESETS,
  MAX_PRESETS_PER_SCOPE,
  MAX_STREAM_SESSIONS_PER_SCOPE,
  sanitizeMarketplacePreset,
  sanitizeMarketplaceReview,
  sanitizeModerationPatch,
  sanitizeObsPresetForServer,
  sanitizeStreamSessionForServer,
} from "./feature-sanitize.mjs";
import { getPublicStats } from "./public-stats.mjs";
import { createFixedWindowRateLimiter } from "./rate-limit.mjs";
import { createSessionToken, getBearerToken, verifySessionToken } from "./auth.mjs";
import { PERMISSIONS, createSessionUser, getPermissionsForUser, hasPermission, normalizeRole, normalizeStatus, sanitizeRolePatch } from "./rbac.mjs";
import { normalizeScores, normalizeSelected } from "../src/lib/scoreUtils.js";

const serverConfig = getServerConfig();
initSentry(serverConfig);
assertProductionReadiness(serverConfig);
const PORT = serverConfig.port;
const mainCollectionName = serverConfig.collections.main;
const countCollectionName = serverConfig.collections.count;
const usersCollectionName = serverConfig.collections.users;
const linkCollectionName = serverConfig.collections.links;
const obsPresetCollectionName = serverConfig.collections.obsPresets;
const obsMarketplaceCollectionName = serverConfig.collections.obsMarketplace;
const streamSessionCollectionName = serverConfig.collections.streamSessions;
const migrationsCollectionName = serverConfig.collections.migrations;
const APP_STARTED_AT = Date.now();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, "../dist");
const DIST_ASSETS_DIR = path.join(DIST_DIR, "assets");
const INDEX_HTML = path.join(DIST_DIR, "index.html");
const db = await getDB(); // Preload DB connection on startup to reduce cold start latency.
const mainCol = db.collection(mainCollectionName);
const countCol = db.collection(countCollectionName);
const usersCol = db.collection(usersCollectionName);
const linkCol = db.collection(linkCollectionName);
const obsPresetCol = db.collection(obsPresetCollectionName);
const obsMarketplaceCol = db.collection(obsMarketplaceCollectionName);
const streamSessionCol = db.collection(streamSessionCollectionName);
const migrationsCol = db.collection(migrationsCollectionName);
const eventsCol = db.collection(EVENTS_COLLECTION);
const logEvent = createEventLogger(eventsCol);
const logObsView = createObsViewLogger(logEvent);
const publicStatsRateLimit = createFixedWindowRateLimiter({ limit: serverConfig.rateLimits.publicStats, windowMs: 60_000 });
const authRateLimit = createFixedWindowRateLimiter({ limit: serverConfig.rateLimits.auth, windowMs: 60_000 });
const writeRateLimit = createFixedWindowRateLimiter({ limit: serverConfig.rateLimits.write, windowMs: 60_000 });

async function dropLegacyPoolIndexes(collection) {
  const legacyIndexes = (await collection.indexes()).filter((index) => Object.prototype.hasOwnProperty.call(index.key, "poolId"));
  await Promise.all(legacyIndexes.map((index) => collection.dropIndex(index.name)));
}

await Promise.all([
  mainCol.createIndex({ owner: 1, game: 1 }),
  countCol.createIndex({ owner: 1, game: 1 }),
  usersCol.createIndex({ username: 1 }, { unique: true }),
  linkCol.createIndex({ game: 1, character: 1 }, { unique: true }),
  obsPresetCol.createIndex({ owner: 1, game: 1, id: 1 }),
  obsPresetCol.createIndex({ owner: 1, updatedAt: -1 }),
  obsMarketplaceCol.createIndex({ game: 1, status: 1, updatedAt: -1 }),
  obsMarketplaceCol.createIndex({ id: 1 }, { unique: true }),
  streamSessionCol.createIndex({ owner: 1, game: 1, startedAt: -1 }),
  streamSessionCol.createIndex({ owner: 1, game: 1, id: 1 }),
  migrationsCol.createIndex({ version: 1 }, { unique: true }),
  eventsCol.createIndex({ owner: 1, ts: -1 }),
  eventsCol.createIndex({ type: 1, ts: -1 }),
]);
await Promise.all([dropLegacyPoolIndexes(mainCol), dropLegacyPoolIndexes(countCol), dropLegacyPoolIndexes(obsPresetCol), dropLegacyPoolIndexes(streamSessionCol)]);

// The old unique {character: 1} index prevents the same character name from
// existing in two games. Drop only that known legacy shape before replacing it.
const legacyLinkIndex = (await linkCol.indexes()).find((index) => (
  index.unique === true
  && Object.keys(index.key).length === 1
  && index.key.character === 1
));
if (legacyLinkIndex) await linkCol.dropIndex(legacyLinkIndex.name);

const app = express();
const httpMetrics = createHttpMetrics({ startedAt: APP_STARTED_AT });
if (serverConfig.trustProxy) app.set("trust proxy", true);
app.use((req, res, next) => {
  const requestId = req.headers["x-request-id"] || `${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
  req.requestId = String(requestId).slice(0, 80);
  res.setHeader("x-request-id", req.requestId);
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("referrer-policy", "strict-origin-when-cross-origin");
  res.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=()");
  if (req.path.startsWith("/api/")) res.setHeader("cache-control", "no-store");
  next();
});
app.use(httpMetrics.middleware);
app.use(express.json({ limit: serverConfig.requestBodyLimit }));

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, uptimeSeconds: Math.round((Date.now() - APP_STARTED_AT) / 1000) });
});

app.get("/api/public/stats", publicStatsRateLimit, async (_req, res) => {
  return res.json(await getPublicStats(usersCol, eventsCol));
});

function toSafeCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(99_999, Math.max(0, Math.trunc(numeric)));
}

function sanitizeCountInput(payload) {
  const next = {};
  if (payload.win != null) next.win = toSafeCount(payload.win);
  if (payload.lose != null) next.lose = toSafeCount(payload.lose);
  if (payload.x2 != null) next.x2 = toSafeCount(payload.x2);
  if (payload.x3 != null) next.x3 = toSafeCount(payload.x3);
  if (payload.text != null) next.text = String(payload.text).slice(0, 240);
  return next;
}

function sanitizeCredential(value) {
  return String(value ?? "").trim();
}

function createSession(user) {
  return createSessionUser(user);
}

async function getAuthenticatedUser(req) {
  const tokenPayload = verifySessionToken(getBearerToken(req));
  if (!tokenPayload?.username) return null;
  const user = await usersCol.findOne(
    { username: tokenPayload.username },
    { projection: { username: 1, role: 1, status: 1, permissions: 1 } },
  );
  if (!user) return null;
  const session = createSession(user);
  return session?.status === "suspended" ? null : session;
}

async function requireAuthenticatedUser(req, res) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "authentication required" });
    return null;
  }
  return user;
}

async function requirePermission(req, res, permission) {
  const user = await requireAuthenticatedUser(req, res);
  if (!user) return null;
  if (!hasPermission(user, permission)) {
    res.status(403).json({ error: "permission denied", permission });
    return null;
  }
  return user;
}

async function requireWritableUser(req, res) {
  return requirePermission(req, res, PERMISSIONS.STATE_WRITE);
}

async function requireAdminUser(req, res) {
  return requirePermission(req, res, PERMISSIONS.ROLE_MANAGE);
}

async function isAdminUsername(owner) {
  const username = sanitizeCredential(owner);
  if (!username) return false;
  return Boolean(await usersCol.findOne({ username, role: "admin" }, { projection: { _id: 1 } }));
}

async function getReadScope(req) {
  const authUser = await getAuthenticatedUser(req);
  const requestScope = getScopeFromRequest(req);
  return {
    ...requestScope,
    owner: authUser?.username ?? requestScope.owner,
    authenticated: Boolean(authUser),
  };
}

async function getWriteScope(req, res) {
  const user = await requireWritableUser(req, res);
  if (!user) return null;
  const requestScope = getScopeFromRequest(req);
  return {
    owner: user.username,
    game: requestScope.game,
  };
}

function getLegacyZzzScope(scope) {
  if (scope.game !== "zzz") return null;
  return {
    owner: scope.owner,
    game: { $exists: false },
  };
}

async function findScopedDoc(collection, scope) {
  const legacyScope = getLegacyZzzScope(scope);
  if (legacyScope) {
    const legacyDoc = await collection.findOne(legacyScope);
    if (legacyDoc) return legacyDoc;
  }
  return collection.findOne(scope);
}

async function getAdminMainDoc(game) {
  const admin = await usersCol.findOne({ role: "admin" }, { projection: { username: 1 } });
  if (!admin?.username) return null;
  return findScopedDoc(mainCol, {
    owner: admin.username,
    game,
  });
}

// Reads the game-scoped character→equipment pairing from `link`.
// `wEngine` remains a read-only fallback for legacy link documents.
async function getLinkMapping(game) {
  const gameFilter = game === "zzz"
    ? { $or: [{ game }, { game: { $exists: false } }] }
    : { game };
  const docs = await linkCol.find(
    gameFilter,
    { projection: { character: 1, equipment: 1, wEngine: 1 } },
  ).sort({ game: 1 }).toArray();
  const mapping = {};
  for (const doc of docs) {
    if (typeof doc?.character !== "string" || !doc.character) continue;
    const equipment = typeof doc.equipment === "string" ? doc.equipment : doc.wEngine;
    mapping[doc.character] = typeof equipment === "string" ? equipment : "";
  }
  return mapping;
}

async function getMainDocByScope(scope) {
  return findScopedDoc(mainCol, scope);
}

async function updateMainByScope(scope, patch) {
  const current = await findScopedDoc(mainCol, scope);
  const filter = current?._id ? { _id: current._id } : scope;
  await mainCol.updateOne(
    filter,
    {
      $set: patch,
      $unset: { poolId: "" },
      $setOnInsert: {
        ...scope,
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true },
  );
}

app.post("/api/auth/register", authRateLimit, async (req, res) => {
  const username = sanitizeCredential(req.body?.username);
  const password = sanitizeCredential(req.body?.password);
  const streamerProof = sanitizeCredential(req.body?.streamerProof);

  if (!username || !password || !streamerProof) {
    return res.status(400).json({ error: "username, password, and streamer proof are required" });
  }

  const existing = await usersCol.findOne({ username });
  if (existing) {
    return res.status(409).json({ error: "username already exists" });
  }

  await usersCol.insertOne({
    username,
    password,
    streamerProof,
    role: "streamer",
    status: "active",
    permissions: [],
    createdAt: new Date().toISOString(),
  });

  return res.json({ ok: true });
});

app.post("/api/auth/login", authRateLimit, async (req, res) => {
  const username = sanitizeCredential(req.body?.username);
  const password = sanitizeCredential(req.body?.password);

  if (!username || !password) {
    return res.status(400).json({ error: "username and password are required" });
  }

  const user = await usersCol.findOne({ username });
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "invalid credentials" });
  }

  const sessionUser = createSession(user);
  if (!sessionUser) {
    return res.status(403).json({ error: "account is suspended" });
  }
  const token = createSessionToken(sessionUser);

  logEvent({ ...getScopeFromRequest(req), owner: sessionUser.username }, "login", { role: sessionUser.role });
  return res.json({ user: sessionUser, token });
});

app.get("/api/state", async (req, res) => {
  const scope = await getReadScope(req);
  const isAdmin = await isAdminUsername(scope.owner);
  if (String(req.headers["x-view"] ?? "").trim().toLowerCase() === "obs") {
    logObsView(scope);
  }

  const [mainDoc, countDoc, adminMainDoc, linkMapping] = await Promise.all([
    getMainDocByScope(scope),
    findScopedDoc(countCol, scope),
    isAdmin ? Promise.resolve(null) : getAdminMainDoc(scope.game),
    getLinkMapping(scope.game),
  ]);

  // Streamers always inherit "selected" from admin's canonical doc so they
  // see the same character lineup as admin for this game. Equipment mapping
  // comes from the dedicated, game-scoped `link` collection.
  const sharedSource = isAdmin ? mainDoc : adminMainDoc;
  const sharedSelected = Array.isArray(sharedSource?.selected)
    ? sharedSource.selected
    : (Array.isArray(mainDoc?.selected) ? mainDoc.selected : undefined);

  res.json({
    authenticated: Boolean(scope.authenticated),
    main: {
      selected: sharedSelected,
      scores: mainDoc?.scores ?? undefined,
      characterEquipment: linkMapping,
      // Legacy response key for clients deployed before the equipment rename.
      characterWEngines: linkMapping,
    },
    count: {
      win: Number(countDoc?.win ?? 0),
      lose: Number(countDoc?.lose ?? 0),
      x2: Number(countDoc?.x2 ?? 0),
      x3: Number(countDoc?.x3 ?? 0),
      text: typeof countDoc?.text === "string" ? countDoc.text : "",
    },
  });
});

function sanitizeLinkMapping(payload) {
  const mapping = payload && typeof payload === "object" ? payload : {};
  const next = {};
  for (const [character, equipment] of Object.entries(mapping)) {
    const cleanCharacter = String(character || "").trim().slice(0, 120);
    if (!cleanCharacter) continue;
    next[cleanCharacter] = String(equipment || "").trim().slice(0, 180);
  }
  return next;
}

app.patch("/api/admin/equipment-links", writeRateLimit, async (req, res) => {
  const user = await requirePermission(req, res, PERMISSIONS.EQUIPMENT_WRITE);
  if (!user) return undefined;
  const scope = getScopeFromRequest(req);
  const mapping = sanitizeLinkMapping(req.body?.mapping);
  const now = new Date().toISOString();

  for (const [character, equipment] of Object.entries(mapping)) {
    await linkCol.updateOne(
      { game: scope.game, character },
      {
        $set: { game: scope.game, character, equipment, updatedAt: now, updatedBy: user.username },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  }

  logEvent({ owner: user.username, game: scope.game }, "settings_change", {
    kind: "equipment_mapping",
    count: Object.keys(mapping).length,
  });
  return res.json({ ok: true, count: Object.keys(mapping).length });
});

app.patch("/api/main", writeRateLimit, async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const user = await getAuthenticatedUser(req);
  const isAdmin = user?.role === "admin";
  const patch = {};

  // Only admin can change shared "selected"; streamer patches for `selected`
  // are silently ignored so they always mirror admin. Character→equipment
  // mapping is now managed through the `link` collection directly in Atlas.
  if (isAdmin && Array.isArray(req.body?.selected)) patch.selected = normalizeSelected(scope.game, req.body.selected);
  if (req.body?.scores && typeof req.body.scores === "object") patch.scores = normalizeScores(scope.game, req.body.scores);

  if (Object.keys(patch).length > 0) {
    const previousMain = await getMainDocByScope(scope);
    await updateMainByScope(scope, patch);

    if (patch.scores) {
      for (const meta of getScoreDeltas(previousMain?.scores, patch.scores)) {
        logEvent(scope, "score_delta", meta);
      }
    }
    if (patch.selected && !haveSameSelection(previousMain?.selected, patch.selected)) {
      logEvent(scope, "settings_change", {
        previousCount: Array.isArray(previousMain?.selected) ? previousMain.selected.length : 0,
        nextCount: patch.selected.length,
      });
    }
  }

  return res.json({ ok: true });
});

app.patch("/api/count", writeRateLimit, async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const patch = sanitizeCountInput(req.body ?? {});
  const current = await findScopedDoc(countCol, scope);
  const filter = current?._id ? { _id: current._id } : scope;
  await countCol.updateOne(
    filter,
    {
      $set: patch,
      $unset: { poolId: "" },
      $setOnInsert: {
        ...scope,
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true },
  );
  return res.json({ ok: true });
});

function buildScopedFilter(scope, extra = {}) {
  return { owner: scope.owner, game: scope.game, ...extra };
}

function getOperationalCollections() {
  return { mainCol, countCol, linkCol, obsPresetCol, obsMarketplaceCol, streamSessionCol };
}

function logAdminAction(admin, req, kind, meta = {}) {
  const scope = getScopeFromRequest(req);
  logEvent({ owner: admin.username, game: scope.game }, "admin_action", { kind, requestId: req.requestId, ...meta });
}

async function countScopedItems(collection, scope) {
  return collection.countDocuments(buildScopedFilter(scope));
}

app.get("/api/obs-presets", async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const presets = await obsPresetCol
    .find(buildScopedFilter(scope), { projection: { _id: 0 } })
    .sort({ pinned: -1, updatedAt: -1 })
    .limit(MAX_PRESETS_PER_SCOPE)
    .toArray();
  return res.json({ presets });
});

app.put("/api/obs-presets/:id", writeRateLimit, async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const now = new Date().toISOString();
  const preset = sanitizeObsPresetForServer({ ...req.body?.preset, id: req.params.id });
  const existingCount = await countScopedItems(obsPresetCol, scope);
  const existing = await obsPresetCol.findOne(buildScopedFilter(scope, { id: preset.id }), { projection: { _id: 1 } });
  if (!existing && existingCount >= MAX_PRESETS_PER_SCOPE) {
    return res.status(409).json({ error: "preset limit reached" });
  }

  const doc = {
    ...scope,
    ...preset,
    updatedAt: now,
    updatedBy: scope.owner,
  };
  await obsPresetCol.updateOne(
    buildScopedFilter(scope, { id: preset.id }),
    { $set: doc, $unset: { poolId: "" }, $setOnInsert: { createdAt: preset.createdAt || now } },
    { upsert: true },
  );
  logEvent(scope, "settings_change", { kind: "obs_preset", presetId: preset.id });
  return res.json({ ok: true, preset: { ...doc, createdAt: preset.createdAt || now } });
});

app.delete("/api/obs-presets/:id", writeRateLimit, async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const id = sanitizeCredential(req.params.id).slice(0, 96);
  await obsPresetCol.deleteOne(buildScopedFilter(scope, { id }));
  logEvent(scope, "settings_change", { kind: "obs_preset_deleted", presetId: id });
  return res.json({ ok: true });
});

app.get("/api/public/obs-preset-marketplace", async (req, res) => {
  const scope = getScopeFromRequest(req);
  const filter = { status: "published" };
  if (scope.game) filter.game = scope.game;
  const presets = await obsMarketplaceCol
    .find(filter, { projection: { _id: 0, createdBy: 0, updatedBy: 0 } })
    .sort({ featured: -1, updatedAt: -1 })
    .limit(MAX_MARKETPLACE_PRESETS)
    .toArray();
  return res.json({ presets });
});

app.get("/api/admin/obs-preset-marketplace", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.MARKETPLACE_REVIEW))) return undefined;
  const scope = getScopeFromRequest(req);
  const filter = scope.game ? { game: scope.game } : {};
  const presets = await obsMarketplaceCol
    .find(filter, { projection: { _id: 0 } })
    .sort({ status: 1, featured: -1, updatedAt: -1 })
    .limit(MAX_MARKETPLACE_PRESETS)
    .toArray();
  return res.json({ presets });
});

app.put("/api/admin/obs-preset-marketplace/:id", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.MARKETPLACE_WRITE);
  if (!admin) return undefined;
  const scope = getScopeFromRequest(req);
  const now = new Date().toISOString();
  const preset = sanitizeMarketplacePreset({ status: "pending", ...req.body?.preset, id: req.params.id }, admin.username);
  const doc = {
    ...preset,
    game: scope.game,
    updatedAt: now,
    updatedBy: admin.username,
  };
  await obsMarketplaceCol.updateOne(
    { id: preset.id },
    { $set: doc, $setOnInsert: { createdAt: preset.createdAt || now, createdBy: admin.username } },
    { upsert: true },
  );
  logEvent({ owner: admin.username, game: scope.game }, "settings_change", {
    kind: "obs_marketplace_preset",
    presetId: preset.id,
    status: preset.status,
  });
  return res.json({ ok: true, preset: { ...doc, createdAt: preset.createdAt || now } });
});

app.patch("/api/admin/obs-preset-marketplace/:id/review", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.MARKETPLACE_REVIEW);
  if (!admin) return undefined;
  const id = sanitizeCredential(req.params.id).slice(0, 96);
  const patch = sanitizeMarketplaceReview(req.body ?? {}, admin.username);
  const result = await obsMarketplaceCol.updateOne(
    { id },
    { $set: { ...patch, updatedAt: new Date().toISOString(), updatedBy: admin.username } },
  );
  if (!result.matchedCount) return res.status(404).json({ error: "marketplace preset not found" });
  logAdminAction(admin, req, "marketplace_review", { presetId: id, status: patch.status });
  return res.json({ ok: true, presetId: id, ...patch });
});

app.delete("/api/admin/obs-preset-marketplace/:id", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.MARKETPLACE_WRITE);
  if (!admin) return undefined;
  const id = sanitizeCredential(req.params.id).slice(0, 96);
  await obsMarketplaceCol.deleteOne({ id });
  logEvent({ owner: admin.username, game: getScopeFromRequest(req).game }, "settings_change", {
    kind: "obs_marketplace_deleted",
    presetId: id,
  });
  return res.json({ ok: true });
});

app.get("/api/stream-sessions", async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const sessions = await streamSessionCol
    .find(buildScopedFilter(scope), { projection: { _id: 0 } })
    .sort({ startedAt: -1, updatedAt: -1 })
    .limit(MAX_STREAM_SESSIONS_PER_SCOPE)
    .toArray();
  return res.json({ sessions });
});

app.put("/api/stream-sessions/:id", writeRateLimit, async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const now = new Date().toISOString();
  const session = sanitizeStreamSessionForServer({ ...req.body?.session, id: req.params.id });
  const existingCount = await countScopedItems(streamSessionCol, scope);
  const existing = await streamSessionCol.findOne(buildScopedFilter(scope, { id: session.id }), { projection: { _id: 1 } });
  if (!existing && existingCount >= MAX_STREAM_SESSIONS_PER_SCOPE) {
    return res.status(409).json({ error: "stream session limit reached" });
  }
  const doc = { ...scope, ...session, updatedAt: now };
  await streamSessionCol.updateOne(
    buildScopedFilter(scope, { id: session.id }),
    { $set: doc, $unset: { poolId: "" }, $setOnInsert: { createdAt: session.createdAt || now } },
    { upsert: true },
  );
  logEvent(scope, "settings_change", { kind: "stream_session", sessionId: session.id, totalDelta: session.summary?.totalDelta ?? 0 });
  return res.json({ ok: true, session: { ...doc, createdAt: session.createdAt || now } });
});

app.delete("/api/stream-sessions/:id", writeRateLimit, async (req, res) => {
  const scope = await getWriteScope(req, res);
  if (!scope) return undefined;
  const id = sanitizeCredential(req.params.id).slice(0, 96);
  await streamSessionCol.deleteOne(buildScopedFilter(scope, { id }));
  return res.json({ ok: true });
});


async function getModerationOwners() {
  const users = await usersCol.find(
    {},
    { projection: { username: 1, role: 1, status: 1, permissions: 1, moderationNote: 1, reasonCode: 1, createdAt: 1, updatedAt: 1, moderatedBy: 1 } },
  ).sort({ role: 1, username: 1 }).limit(500).toArray();
  return users.map((user) => ({
    username: user.username,
    role: normalizeRole(user.role),
    status: normalizeStatus(user.status),
    permissions: getPermissionsForUser(user),
    moderationNote: typeof user.moderationNote === "string" ? user.moderationNote : "",
    reasonCode: typeof user.reasonCode === "string" ? user.reasonCode : "",
    moderatedBy: typeof user.moderatedBy === "string" ? user.moderatedBy : "",
    createdAt: user.createdAt || "",
    updatedAt: user.updatedAt || "",
  }));
}

app.get("/api/admin/moderation/owners", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.MODERATION_READ))) return undefined;
  return res.json({ owners: await getModerationOwners() });
});

app.patch("/api/admin/moderation/owners/:username", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.MODERATION_WRITE);
  if (!admin) return undefined;
  const username = sanitizeCredential(req.params.username).slice(0, 80);
  const patch = { ...sanitizeModerationPatch(req.body ?? {}), ...sanitizeRolePatch(req.body ?? {}) };
  if (!username) return res.status(400).json({ error: "username is required" });
  if (username === admin.username && patch.status === "suspended") return res.status(400).json({ error: "admin cannot suspend self" });
  if ((patch.role || patch.permissions) && !hasPermission(admin, PERMISSIONS.ROLE_MANAGE)) {
    return res.status(403).json({ error: "role management permission required" });
  }

  const result = await usersCol.updateOne(
    { username },
    { $set: { ...patch, updatedAt: new Date().toISOString(), moderatedBy: admin.username } },
  );
  if (!result.matchedCount) return res.status(404).json({ error: "user not found" });

  logEvent({ owner: username, game: getScopeFromRequest(req).game }, "settings_change", {
    kind: "moderation",
    status: patch.status,
    reasonCode: patch.reasonCode,
    moderatedBy: admin.username,
  });
  logAdminAction(admin, req, "moderation_status", { targetOwner: username, status: patch.status, reasonCode: patch.reasonCode });
  return res.json({ ok: true, owner: username, ...patch });
});

app.get("/api/admin/ops/health", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.OPS_READ))) return undefined;
  return res.json(await getOperationsHealth(db, getOperationalCollections(), APP_STARTED_AT));
});

app.get("/api/admin/ops/metrics", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.METRICS_READ))) return undefined;
  return res.json(httpMetrics.getSnapshot());
});

app.get("/api/admin/audit/export", async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.EVENTS_READ);
  if (!admin) return undefined;
  const payload = await exportAuditEvents(eventsCol, req.query ?? {});
  logAdminAction(admin, req, "audit_export", { count: payload.events.length });
  if (req.query.format === "csv") {
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", `attachment; filename="audit-events-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send(`\uFEFF${payload.csv}`);
  }
  return res.json(payload);
});

app.get("/api/admin/ops/backup", async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.BACKUP_EXPORT);
  if (!admin) return undefined;
  const backup = await buildBackupSnapshot(getOperationalCollections(), req.query ?? {});
  logAdminAction(admin, req, "backup_export", { counts: backup.counts, scope: backup.scope });
  return res.json(backup);
});

app.post("/api/admin/ops/restore-preview", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.BACKUP_RESTORE);
  if (!admin) return undefined;
  const validation = validateBackupPayload(req.body?.backup ?? req.body ?? {});
  logAdminAction(admin, req, "backup_restore_preview", { ok: validation.ok, counts: validation.counts });
  return res.status(validation.ok ? 200 : 400).json(validation);
});

app.post("/api/admin/ops/restore", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.BACKUP_RESTORE);
  if (!admin) return undefined;
  if (req.body?.confirm !== BACKUP_CONFIRM_PHRASE) {
    return res.status(400).json({ error: `confirm must equal ${BACKUP_CONFIRM_PHRASE}` });
  }
  const result = await restoreBackupSnapshot(getOperationalCollections(), req.body?.backup ?? {});
  logAdminAction(admin, req, "backup_restore", { ok: result.ok, restored: result.restored, errors: result.errors });
  return res.status(result.ok ? 200 : 400).json(result);
});

app.get("/api/admin/ops/migrations", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.MIGRATION_READ))) return undefined;
  return res.json(await getMigrationState(migrationsCol));
});

async function runSinglePoolMigration() {
  const collections = [mainCol, countCol, obsPresetCol, streamSessionCol, eventsCol];
  const results = await Promise.all(collections.map((collection) => (
    collection.updateMany({ poolId: { $exists: true } }, { $unset: { poolId: "" } })
  )));
  await Promise.all([dropLegacyPoolIndexes(mainCol), dropLegacyPoolIndexes(countCol), dropLegacyPoolIndexes(obsPresetCol), dropLegacyPoolIndexes(streamSessionCol)]);
  return results.reduce((sum, result) => sum + Number(result.modifiedCount || 0), 0);
}

app.post("/api/admin/ops/migrations/run", writeRateLimit, async (req, res) => {
  const admin = await requirePermission(req, res, PERMISSIONS.MIGRATION_RUN);
  if (!admin) return undefined;
  const modifiedDocuments = await runSinglePoolMigration();
  const migration = await markMigrationRun(migrationsCol, admin.username);
  logAdminAction(admin, req, "migration_run", { version: migration.version, modifiedDocuments });
  return res.json({ ok: true, migration, modifiedDocuments });
});

app.get("/api/admin/events", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.EVENTS_READ))) return undefined;

  const requestedLimit = Number.parseInt(String(req.query.limit ?? "50"), 10);
  const requestedOffset = Number.parseInt(String(req.query.offset ?? "0"), 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(200, Math.max(1, requestedLimit)) : 50;
  const offset = Number.isFinite(requestedOffset) ? Math.max(0, requestedOffset) : 0;
  const filter = {};
  if (req.query.game) filter.game = String(req.query.game);
  if (req.query.owner) filter.owner = String(req.query.owner);
  if (req.query.startDate || req.query.endDate) {
    filter.ts = {};
    if (req.query.startDate) filter.ts.$gte = new Date(`${req.query.startDate}T00:00:00.000Z`);
    if (req.query.endDate) filter.ts.$lte = new Date(`${req.query.endDate}T23:59:59.999Z`);
  }
  const [events, total] = await Promise.all([
    eventsCol.find(filter).sort({ ts: -1 }).skip(offset).limit(limit).toArray(),
    eventsCol.countDocuments(filter),
  ]);

  return res.json({ events, limit, offset, total });
});

app.get("/api/admin/analytics/summary", async (req, res) => {
  if (!(await requirePermission(req, res, PERMISSIONS.ANALYTICS_READ))) return undefined;

  return res.json(await getAnalyticsSummary(eventsCol, new Date(), {
    game: String(req.query.game || ""),
    owner: String(req.query.owner || ""),
    startDate: String(req.query.startDate || ""),
    endDate: String(req.query.endDate || ""),
  }));
});

// Serve built frontend in production environments (e.g. Render).
app.use("/assets", express.static(DIST_ASSETS_DIR, { fallthrough: false }));
app.use(express.static(DIST_DIR));
app.get(/^(?!\/api).*/, (req, res) => {
  if (path.extname(req.path)) {
    res.status(404).end();
    return;
  }
  res.sendFile(INDEX_HTML);
});

app.use((error, req, res, _next) => {
  const isMissingAsset = req.path.startsWith("/assets/") && error?.status === 404;
  if (isMissingAsset) {
    res.status(404).end();
    return;
  }
  console.error(`[server] ${req.requestId || "no-request-id"}`, error);
  captureException(error, { requestId: req.requestId, path: req.path, method: req.method });
  if (res.headersSent) return;
  return res.status(500).json({ error: "internal server error", requestId: req.requestId });
});

const server = app.listen(PORT, () => {
  console.log(`[server] mode=${serverConfig.nodeEnv}`);
  console.log(`[server] dist=${DIST_DIR}`);
  console.log(`[server] db=${serverConfig.mongodbDb}`);
  console.log(`[server] collections main=${mainCollectionName} count=${countCollectionName} users=${usersCollectionName} links=${linkCollectionName} events=${EVENTS_COLLECTION}`);
  console.log(`[server] listening=http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`[server] ${signal} received; closing HTTP and Mongo connections.`);
  server.close(async () => {
    try {
      await flushSentry();
      await closeDB();
      process.exit(0);
    } catch (error) {
      console.error("[server] shutdown failed", error);
      process.exit(1);
    }
  });
}

process.on("SIGTERM", () => { void shutdown("SIGTERM"); });
process.on("SIGINT", () => { void shutdown("SIGINT"); });
