import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { EVENTS_COLLECTION, getDB } from "./db.mjs";
import { getScopeFromRequest } from "./game-scope.mjs";
import {
  createEventLogger,
  createObsViewLogger,
  getScoreDeltas,
  haveSameSelection,
} from "./events.mjs";
import { getAnalyticsSummary } from "./analytics.mjs";
import { getPublicStats } from "./public-stats.mjs";
import { createFixedWindowRateLimiter } from "./rate-limit.mjs";

const PORT = Number(process.env.PORT || 8787);
const MAIN_COLLECTION = process.env.MAIN_COLLECTION || "game_states";
const COUNT_COLLECTION = process.env.COUNT_COLLECTION || "counter_summaries";
const USERS_COLLECTION = process.env.USERS_COLLECTION || "users";
const LINK_COLLECTION = process.env.LINK_COLLECTION || "character_equipment_links";
const ADMIN_USERNAME = "hxrmtgenter";
const ADMIN_PASSWORD = "mtgtrankhai123";
const ADMIN_POOL_ID = "default";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, "../dist");
const INDEX_HTML = path.join(DIST_DIR, "index.html");
const db = await getDB(); // Preload DB connection on startup to reduce cold start latency.
const mainCol = db.collection(MAIN_COLLECTION);
const countCol = db.collection(COUNT_COLLECTION);
const usersCol = db.collection(USERS_COLLECTION);
const linkCol = db.collection(LINK_COLLECTION);
const eventsCol = db.collection(EVENTS_COLLECTION);
const logEvent = createEventLogger(eventsCol);
const logObsView = createObsViewLogger(logEvent);
const publicStatsRateLimit = createFixedWindowRateLimiter({ limit: 30, windowMs: 60_000 });

async function dropLegacyScopeIndex(collection) {
  const legacyIndex = (await collection.indexes()).find((index) => {
    const keys = Object.keys(index.key);
    return keys.length === 2 && index.key.owner === 1 && index.key.poolId === 1;
  });
  if (legacyIndex) await collection.dropIndex(legacyIndex.name);
}

await Promise.all([
  mainCol.createIndex({ owner: 1, poolId: 1, game: 1 }),
  countCol.createIndex({ owner: 1, poolId: 1, game: 1 }),
  usersCol.createIndex({ username: 1 }, { unique: true }),
  linkCol.createIndex({ game: 1, character: 1 }, { unique: true }),
  eventsCol.createIndex({ owner: 1, ts: -1 }),
  eventsCol.createIndex({ type: 1, ts: -1 }),
]);
await Promise.all([dropLegacyScopeIndex(mainCol), dropLegacyScopeIndex(countCol)]);

// The old unique {character: 1} index prevents the same character name from
// existing in two games. Drop only that known legacy shape before replacing it.
const legacyLinkIndex = (await linkCol.indexes()).find((index) => (
  index.unique === true
  && Object.keys(index.key).length === 1
  && index.key.character === 1
));
if (legacyLinkIndex) await linkCol.dropIndex(legacyLinkIndex.name);

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get("/api/public/stats", publicStatsRateLimit, async (_req, res) => {
  return res.json(await getPublicStats(usersCol, eventsCol, ADMIN_USERNAME));
});

function sanitizeCountInput(payload) {
  const next = {};
  if (payload.win != null) next.win = Number(payload.win) || 0;
  if (payload.lose != null) next.lose = Number(payload.lose) || 0;
  if (payload.x2 != null) next.x2 = Number(payload.x2) || 0;
  if (payload.x3 != null) next.x3 = Number(payload.x3) || 0;
  if (payload.text != null) next.text = String(payload.text);
  return next;
}

function sanitizeCredential(value) {
  return String(value ?? "").trim();
}

function createSession(user) {
  return {
    username: user.username,
    role: user.role,
  };
}

function isAdminOwner(owner) {
  return String(owner ?? "").toLowerCase() === ADMIN_USERNAME.toLowerCase();
}

function getLegacyZzzScope(scope) {
  if (scope.game !== "zzz") return null;
  return {
    owner: scope.owner,
    poolId: scope.poolId,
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
  return findScopedDoc(mainCol, {
    owner: ADMIN_USERNAME,
    poolId: ADMIN_POOL_ID,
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
      $setOnInsert: {
        ...scope,
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true },
  );
}

app.post("/api/auth/register", async (req, res) => {
  const username = sanitizeCredential(req.body?.username);
  const password = sanitizeCredential(req.body?.password);
  const streamerProof = sanitizeCredential(req.body?.streamerProof);

  if (!username || !password || !streamerProof) {
    return res.status(400).json({ error: "username, password, and streamer proof are required" });
  }

  if (username.toLowerCase() === ADMIN_USERNAME.toLowerCase()) {
    return res.status(409).json({ error: "username is reserved" });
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
    createdAt: new Date().toISOString(),
  });

  return res.json({ ok: true });
});

app.post("/api/auth/login", async (req, res) => {
  const username = sanitizeCredential(req.body?.username);
  const password = sanitizeCredential(req.body?.password);

  if (!username || !password) {
    return res.status(400).json({ error: "username and password are required" });
  }

  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    logEvent({ ...getScopeFromRequest(req), owner: username }, "login", { role: "admin" });
    return res.json({ user: createSession({ username, role: "admin" }) });
  }

  const user = await usersCol.findOne({ username });
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "invalid credentials" });
  }

  logEvent({ ...getScopeFromRequest(req), owner: user.username }, "login", { role: "streamer" });
  return res.json({ user: createSession({ username: user.username, role: "streamer" }) });
});

app.get("/api/state", async (req, res) => {
  const scope = getScopeFromRequest(req);
  const isAdmin = isAdminOwner(scope.owner);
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

app.patch("/api/main", async (req, res) => {
  const scope = getScopeFromRequest(req);
  const isAdmin = isAdminOwner(scope.owner);
  const patch = {};

  // Only admin can change shared "selected"; streamer patches for `selected`
  // are silently ignored so they always mirror admin. Character→equipment
  // mapping is now managed through the `link` collection directly in Atlas.
  if (isAdmin && Array.isArray(req.body?.selected)) patch.selected = req.body.selected;
  if (req.body?.scores && typeof req.body.scores === "object") patch.scores = req.body.scores;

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

  res.json({ ok: true });
});

app.patch("/api/count", async (req, res) => {
  const scope = getScopeFromRequest(req);
  const patch = sanitizeCountInput(req.body ?? {});
  const current = await findScopedDoc(countCol, scope);
  const filter = current?._id ? { _id: current._id } : scope;
  await countCol.updateOne(
    filter,
    {
      $set: patch,
      $setOnInsert: {
        ...scope,
        createdAt: new Date().toISOString(),
      },
    },
    { upsert: true },
  );
  res.json({ ok: true });
});

app.get("/api/admin/events", async (req, res) => {
  const scope = getScopeFromRequest(req);
  if (!isAdminOwner(scope.owner)) {
    return res.status(403).json({ error: "admin access required" });
  }

  const requestedLimit = Number.parseInt(String(req.query.limit ?? "50"), 10);
  const requestedOffset = Number.parseInt(String(req.query.offset ?? "0"), 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(200, Math.max(1, requestedLimit)) : 50;
  const offset = Number.isFinite(requestedOffset) ? Math.max(0, requestedOffset) : 0;
  const [events, total] = await Promise.all([
    eventsCol.find({}).sort({ ts: -1 }).skip(offset).limit(limit).toArray(),
    eventsCol.countDocuments({}),
  ]);

  return res.json({ events, limit, offset, total });
});

app.get("/api/admin/analytics/summary", async (req, res) => {
  const scope = getScopeFromRequest(req);
  if (!isAdminOwner(scope.owner)) {
    return res.status(403).json({ error: "admin access required" });
  }

  return res.json(await getAnalyticsSummary(eventsCol));
});

// Serve built frontend in production environments (e.g. Render).
app.use(express.static(DIST_DIR));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(INDEX_HTML);
});

app.listen(PORT, () => {
  console.log(`Mongo API running at http://localhost:${PORT}`);
});
