import crypto from "node:crypto";
import { normalizeScores, normalizeSelected } from "../src/lib/scoreUtils.js";
import { sanitizeMarketplacePreset, sanitizeObsPresetForServer, sanitizeStreamSessionForServer } from "./feature-sanitize.mjs";
import { ALLOWED_GAMES, sanitizeGame } from "./game-scope.mjs";

export const BACKUP_VERSION = 3;
export const SCHEMA_VERSION = "2026-07-single-pool-v3";
export const BACKUP_CONFIRM_PHRASE = "RESTORE_CHARACTER_COUNTER";

const MAX_EXPORT_ROWS = 5000;
const MAX_RESTORE_ITEMS = 5000;
const DATA_COLLECTIONS = Object.freeze([
  "mainStates",
  "countSummaries",
  "equipmentLinks",
  "obsPresets",
  "obsMarketplace",
  "streamSessions",
]);

function cleanText(value, maxLength = 160) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function computeBackupChecksum(snapshot = {}) {
  const payload = {
    version: snapshot.version,
    scope: snapshot.scope || {},
    counts: snapshot.counts || {},
    data: snapshot.data || {},
  };
  return crypto.createHash("sha256").update(stableJson(payload)).digest("hex");
}


function withoutMongoId(doc = {}) {
  const { _id, password, passwordHash, streamerProof, ...rest } = doc;
  return rest;
}

function normalizeScopeDoc(doc = {}) {
  return {
    ...withoutMongoId(doc),
    owner: cleanText(doc.owner, 80) || "anonymous",
    game: sanitizeGame(doc.game),
  };
}

function normalizeMainState(doc = {}) {
  const base = normalizeScopeDoc(doc);
  return {
    ...base,
    selected: normalizeSelected(base.game, Array.isArray(doc.selected) ? doc.selected : []),
    scores: normalizeScores(base.game, doc.scores && typeof doc.scores === "object" ? doc.scores : {}),
    createdAt: cleanText(doc.createdAt, 40) || toIso(),
    updatedAt: cleanText(doc.updatedAt, 40) || toIso(),
  };
}

function normalizeCountSummary(doc = {}) {
  const base = normalizeScopeDoc(doc);
  const next = { ...base, createdAt: cleanText(doc.createdAt, 40) || toIso(), updatedAt: cleanText(doc.updatedAt, 40) || toIso() };
  for (const key of ["win", "lose", "x2", "x3"]) {
    const value = Number(doc[key]);
    next[key] = Number.isFinite(value) ? Math.max(0, Math.min(99999, Math.trunc(value))) : 0;
  }
  if (doc.text != null) next.text = cleanText(doc.text, 240);
  return next;
}

function normalizeEquipmentLink(doc = {}) {
  return {
    game: sanitizeGame(doc.game),
    character: cleanText(doc.character, 120),
    equipment: cleanText(doc.equipment ?? doc.wEngine, 120),
    createdAt: cleanText(doc.createdAt, 40) || toIso(),
    updatedAt: cleanText(doc.updatedAt, 40) || toIso(),
    updatedBy: cleanText(doc.updatedBy, 80),
  };
}

function normalizeMarketplace(doc = {}, fallbackAuthor = "system") {
  return sanitizeMarketplacePreset(doc, fallbackAuthor);
}

function normalizePreset(doc = {}) {
  const base = normalizeScopeDoc(doc);
  return { ...base, ...sanitizeObsPresetForServer(doc) };
}

function normalizeSession(doc = {}) {
  const base = normalizeScopeDoc(doc);
  return { ...base, ...sanitizeStreamSessionForServer(doc) };
}

function makeCsvCell(value) {
  const raw = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${raw.replaceAll('"', '""')}"`;
}

export function documentsToCsv(documents = []) {
  const keys = Array.from(documents.reduce((set, doc) => {
    Object.keys(doc || {}).forEach((key) => set.add(key));
    return set;
  }, new Set(["ts", "owner", "game", "type", "meta"])));
  return [
    keys.map(makeCsvCell).join(","),
    ...documents.map((doc) => keys.map((key) => makeCsvCell(doc?.[key])).join(",")),
  ].join("\n");
}

export function buildDateFilter(query = {}) {
  const filter = {};
  if (query.game) filter.game = sanitizeGame(query.game);
  if (query.owner) filter.owner = cleanText(query.owner, 80);
  if (query.startDate || query.endDate) {
    filter.ts = {};
    if (query.startDate) filter.ts.$gte = new Date(`${cleanText(query.startDate, 10)}T00:00:00.000Z`);
    if (query.endDate) filter.ts.$lte = new Date(`${cleanText(query.endDate, 10)}T23:59:59.999Z`);
  }
  return filter;
}

export async function exportAuditEvents(eventsCol, query = {}) {
  const limit = Math.max(1, Math.min(MAX_EXPORT_ROWS, Number.parseInt(String(query.limit ?? MAX_EXPORT_ROWS), 10) || MAX_EXPORT_ROWS));
  const filter = buildDateFilter(query);
  if (query.type) filter.type = cleanText(query.type, 80);
  const events = await eventsCol.find(filter, { projection: { _id: 0 } }).sort({ ts: -1 }).limit(limit).toArray();
  return {
    generatedAt: toIso(),
    limit,
    filter,
    events,
    csv: documentsToCsv(events),
  };
}

async function readAll(collection, filter = {}, limit = MAX_RESTORE_ITEMS) {
  return collection.find(filter, { projection: { _id: 0 } }).limit(limit).toArray();
}

export async function buildBackupSnapshot(collections, options = {}) {
  const owner = cleanText(options.owner, 80);
  const game = options.game ? sanitizeGame(options.game) : "";
  const scopedFilter = {};
  if (owner) scopedFilter.owner = owner;
  if (game) scopedFilter.game = game;
  const gameFilter = game ? { game } : {};
  const [mainStates, countSummaries, equipmentLinks, obsPresets, obsMarketplace, streamSessions] = await Promise.all([
    readAll(collections.mainCol, scopedFilter),
    readAll(collections.countCol, scopedFilter),
    readAll(collections.linkCol, gameFilter),
    readAll(collections.obsPresetCol, scopedFilter),
    readAll(collections.obsMarketplaceCol, gameFilter),
    readAll(collections.streamSessionCol, scopedFilter),
  ]);
  const snapshot = {
    version: BACKUP_VERSION,
    generatedAt: toIso(),
    scope: { owner, game },
    note: "Password hashes, streamer proofs and Mongo _id values are intentionally excluded.",
    counts: {
      mainStates: mainStates.length,
      countSummaries: countSummaries.length,
      equipmentLinks: equipmentLinks.length,
      obsPresets: obsPresets.length,
      obsMarketplace: obsMarketplace.length,
      streamSessions: streamSessions.length,
    },
    data: {
      mainStates: mainStates.map(normalizeMainState),
      countSummaries: countSummaries.map(normalizeCountSummary),
      equipmentLinks: equipmentLinks.map(normalizeEquipmentLink).filter((item) => item.character),
      obsPresets: obsPresets.map(normalizePreset),
      obsMarketplace: obsMarketplace.map((item) => normalizeMarketplace(item, item.author || "backup")),
      streamSessions: streamSessions.map(normalizeSession),
    },
  };
  return { ...snapshot, checksum: computeBackupChecksum(snapshot) };
}

export function validateBackupPayload(payload = {}) {
  const errors = [];
  const warnings = [];
  if (Number(payload.version) !== BACKUP_VERSION) errors.push(`Unsupported backup version: ${payload.version ?? "missing"}`);
  if (!payload.data || typeof payload.data !== "object") errors.push("Missing backup data object.");
  const counts = {};
  for (const key of DATA_COLLECTIONS) {
    const items = payload.data?.[key];
    counts[key] = Array.isArray(items) ? items.length : 0;
    if (items && !Array.isArray(items)) errors.push(`${key} must be an array.`);
    if (counts[key] > MAX_RESTORE_ITEMS) errors.push(`${key} exceeds restore limit ${MAX_RESTORE_ITEMS}.`);
  }
  if (payload.checksum) {
    const expectedChecksum = computeBackupChecksum(payload);
    if (payload.checksum !== expectedChecksum) errors.push("Backup checksum mismatch; payload may have been modified.");
  } else {
    warnings.push("Backup has no checksum; restore is allowed for compatibility but should be re-exported.");
  }
  return { ok: errors.length === 0, errors, warnings, counts };
}

async function upsertMany(collection, items, keySelector, sanitizer) {
  let upserted = 0;
  for (const raw of items) {
    const item = sanitizer(raw);
    const key = keySelector(item);
    if (!key || Object.values(key).some((value) => value == null || value === "")) continue;
    await collection.updateOne(key, { $set: item, $unset: { poolId: "" }, $setOnInsert: { createdAt: item.createdAt || toIso() } }, { upsert: true });
    upserted += 1;
  }
  return upserted;
}

export async function restoreBackupSnapshot(collections, payload = {}) {
  const validation = validateBackupPayload(payload);
  if (!validation.ok) return { ok: false, ...validation, restored: {} };
  const data = payload.data || {};
  const restored = {
    mainStates: await upsertMany(collections.mainCol, data.mainStates || [], (item) => ({ owner: item.owner, game: item.game }), normalizeMainState),
    countSummaries: await upsertMany(collections.countCol, data.countSummaries || [], (item) => ({ owner: item.owner, game: item.game }), normalizeCountSummary),
    equipmentLinks: await upsertMany(collections.linkCol, data.equipmentLinks || [], (item) => ({ game: item.game, character: item.character }), normalizeEquipmentLink),
    obsPresets: await upsertMany(collections.obsPresetCol, data.obsPresets || [], (item) => ({ owner: item.owner, game: item.game, id: item.id }), normalizePreset),
    obsMarketplace: await upsertMany(collections.obsMarketplaceCol, data.obsMarketplace || [], (item) => ({ id: item.id }), (item) => normalizeMarketplace(item, item.author || "restore")),
    streamSessions: await upsertMany(collections.streamSessionCol, data.streamSessions || [], (item) => ({ owner: item.owner, game: item.game, id: item.id }), normalizeSession),
  };
  return { ok: true, errors: [], counts: validation.counts, restored };
}

export async function getOperationsHealth(db, collections, startedAt = Date.now()) {
  const [ping, stats] = await Promise.allSettled([
    db.command({ ping: 1 }),
    db.stats(),
  ]);
  const collectionNames = await Promise.all(Object.entries(collections).map(async ([name, collection]) => {
    try {
      const indexes = await collection.indexes();
      return { name, indexes: indexes.length };
    } catch (error) {
      return { name, error: error instanceof Error ? error.message : "unknown" };
    }
  }));
  return {
    ok: ping.status === "fulfilled",
    db: ping.status === "fulfilled" ? "ok" : "error",
    dbName: stats.status === "fulfilled" ? stats.value.db : "unknown",
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    memory: process.memoryUsage(),
    collections: collectionNames,
    schemaVersion: SCHEMA_VERSION,
    generatedAt: toIso(),
  };
}

export async function getMigrationState(migrationsCol) {
  const docs = await migrationsCol.find({}, { projection: { _id: 0 } }).sort({ ranAt: -1 }).limit(25).toArray();
  return {
    currentVersion: docs[0]?.version || "uninitialized",
    expectedVersion: SCHEMA_VERSION,
    pending: docs[0]?.version !== SCHEMA_VERSION,
    history: docs,
  };
}

export async function markMigrationRun(migrationsCol, adminUsername) {
  const doc = {
    version: SCHEMA_VERSION,
    ranAt: toIso(),
    ranBy: cleanText(adminUsername, 80),
    operations: [
      "ensure-indexes-on-startup",
      "verify-production-grade-feature-collections",
      "record-schema-version",
    ],
  };
  await migrationsCol.updateOne({ version: SCHEMA_VERSION }, { $set: doc }, { upsert: true });
  return doc;
}
