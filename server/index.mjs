import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { getDB } from "./db.mjs";

const PORT = Number(process.env.PORT || 8787);
const MAIN_COLLECTION = process.env.MAIN_COLLECTION || "main";
const COUNT_COLLECTION = process.env.COUNT_COLLECTION || "count";
const USERS_COLLECTION = process.env.USERS_COLLECTION || "user";
const LINK_COLLECTION = process.env.LINK_COLLECTION || "link";
const ADMIN_USERNAME = "hxrmtgenter";
const ADMIN_PASSWORD = "mtgtrankhai123";
const ADMIN_POOL_ID = "default";
const ADMIN_SCOPE = Object.freeze({ owner: ADMIN_USERNAME, poolId: ADMIN_POOL_ID });
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, "../dist");
const INDEX_HTML = path.join(DIST_DIR, "index.html");
const db = await getDB(); // Preload DB connection on startup to reduce cold start latency.
const mainCol = db.collection(MAIN_COLLECTION);
const countCol = db.collection(COUNT_COLLECTION);
const usersCol = db.collection(USERS_COLLECTION);
const linkCol = db.collection(LINK_COLLECTION);

await Promise.all([
  mainCol.createIndex({ owner: 1, poolId: 1 }),
  countCol.createIndex({ owner: 1, poolId: 1 }),
  usersCol.createIndex({ username: 1 }, { unique: true }),
  linkCol.createIndex({ character: 1 }, { unique: true }),
]);

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true });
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

function sanitizeScope(value, fallback = "default") {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
}

function getScopeFromRequest(req) {
  return {
    owner: sanitizeScope(req.headers["x-owner"], "anonymous"),
    poolId: sanitizeScope(req.headers["x-pool-id"], "default"),
  };
}

function isAdminOwner(owner) {
  return String(owner ?? "").toLowerCase() === ADMIN_USERNAME.toLowerCase();
}

async function getAdminMainDoc() {
  return mainCol.findOne(ADMIN_SCOPE);
}

// Reads character→W-Engine pairing from the `link` collection.
// Each document in `link` has the shape: { character: string, wEngine: string }.
async function getLinkMapping() {
  const docs = await linkCol.find({}, { projection: { character: 1, wEngine: 1 } }).toArray();
  const mapping = {};
  for (const doc of docs) {
    if (typeof doc?.character !== "string" || !doc.character) continue;
    mapping[doc.character] = typeof doc.wEngine === "string" ? doc.wEngine : "";
  }
  return mapping;
}

async function getMainDocByScope(scope) {
  const direct = await mainCol.findOne(scope);
  if (direct) return direct;
  return null;
}

async function updateMainByScope(scope, patch) {
  await mainCol.updateOne(
    scope,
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
    return res.json({ user: createSession({ username, role: "admin" }) });
  }

  const user = await usersCol.findOne({ username });
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "invalid credentials" });
  }

  return res.json({ user: createSession({ username: user.username, role: "streamer" }) });
});

app.get("/api/state", async (req, res) => {
  const scope = getScopeFromRequest(req);
  const isAdmin = isAdminOwner(scope.owner);

  const [mainDoc, countDoc, adminMainDoc, linkMapping] = await Promise.all([
    getMainDocByScope(scope),
    countCol.findOne(scope),
    isAdmin ? Promise.resolve(null) : getAdminMainDoc(),
    getLinkMapping(),
  ]);

  // Streamers always inherit "selected" from admin's canonical doc so they
  // see the same character lineup as admin. The character→W-Engine mapping
  // now comes from the dedicated `link` collection (shared globally).
  const sharedSource = isAdmin ? mainDoc : adminMainDoc;
  const sharedSelected = Array.isArray(sharedSource?.selected)
    ? sharedSource.selected
    : (Array.isArray(mainDoc?.selected) ? mainDoc.selected : undefined);

  res.json({
    main: {
      selected: sharedSelected,
      scores: mainDoc?.scores ?? undefined,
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
  // are silently ignored so they always mirror admin. Character→W-Engine
  // mapping is now managed through the `link` collection directly in Atlas.
  if (isAdmin && Array.isArray(req.body?.selected)) patch.selected = req.body.selected;
  if (req.body?.scores && typeof req.body.scores === "object") patch.scores = req.body.scores;

  if (Object.keys(patch).length > 0) {
    await updateMainByScope(scope, patch);
  }

  res.json({ ok: true });
});

app.patch("/api/count", async (req, res) => {
  const scope = getScopeFromRequest(req);
  const patch = sanitizeCountInput(req.body ?? {});
  await countCol.updateOne(
    scope,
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

// Serve built frontend in production environments (e.g. Render).
app.use(express.static(DIST_DIR));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(INDEX_HTML);
});

app.listen(PORT, () => {
  console.log(`Mongo API running at http://localhost:${PORT}`);
});
