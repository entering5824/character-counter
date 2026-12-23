import { createPersonalData } from "./modules/auth/personal-data.mjs";
import { createObsStream } from "./http/obs-stream.mjs";
import { createOperations } from "./modules/management/operations.mjs";
import { attachWeaponLookup, targetConfig } from "./modules/assets/target.mjs";
import "dotenv/config";
import { initTelemetry, flushTelemetry } from "./telemetry.mjs";
import { access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";
import { createApp } from "./app.mjs";
import { createUsersRepository } from "./modules/auth/users-repository.mjs";
import { createReadRepositories } from "./modules/read/read-repositories.mjs";
import { createReadModel } from "./modules/read/read-model.mjs";
import { createCounterRepositories } from "./modules/counters/repositories.mjs";
import { createCounterService } from "./modules/counters/service.mjs";
import { createAdminCatalog, createAdminCatalogRepository } from "./modules/catalog/admin-catalog.mjs";
import { createCatalogImportService } from "./modules/catalog/import.mjs";
import { createBulkCatalogService } from "./modules/catalog/bulk.mjs";
import { createRosterRepository, createRosterService } from "./modules/roster/roster.mjs";
import { createStorageInventory, createAssetsService } from "./modules/assets/assets.mjs";
import { createManifestReferenceScanner } from "./modules/assets/manifests.mjs";
import { createManagementRepository, createManagementService } from "./modules/management/management.mjs";
import { createAccountsRepository, createAccountsService } from "./modules/management/accounts.mjs";
import { createBackupService } from "./modules/management/backup.mjs";
import { createPublicRepository, createPublicService } from "./modules/public/public.mjs";
import { ensureIndex, ensureRuntimeIndexes } from "./db/indexes.mjs";
import { createSecurityStore } from "./modules/auth/security-store.mjs";

// Explicit settings prevent accidentally connecting the incomplete rebuild to
// the database configured for the running application.
await initTelemetry();
const integrated = process.env.REBUILD_BACKEND === "1";
const uri = process.env.REBUILD_MONGODB_URI || (integrated ? process.env.MONGODB_URI : "");
const database = process.env.REBUILD_MONGODB_DB || (integrated ? (process.env.MONGODB_DB || "GachaCounter") : "");
const secret = process.env.REBUILD_SESSION_SECRET || (integrated ? process.env.SESSION_SECRET : "");
const port = Number(process.env.REBUILD_PORT || (integrated ? (process.env.PORT || 8787) : 8788));
if (!uri || !database || !secret || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Set REBUILD_MONGODB_URI, REBUILD_MONGODB_DB, REBUILD_SESSION_SECRET and a valid REBUILD_PORT.");
}
const drainMs = Number(process.env.SHUTDOWN_TIMEOUT_MS || 25000);
if (!Number.isInteger(drainMs) || drainMs < 1000 || drainMs > 120000) throw new Error("Invalid SHUTDOWN_TIMEOUT_MS");
if (!["ensure", "verify"].includes(process.env.RUNTIME_INDEX_MODE || "ensure")) throw new Error("Invalid RUNTIME_INDEX_MODE");
const target = targetConfig();
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
await client.connect();
let closing = false;
let server;
let obsStream;
try {
  const db = client.db(database);
  if (integrated) {
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    const missing = ["users", "characters", "scores"].filter((name) => !existing.has(name));
    if (missing.length) throw new Error(`Refusing integrated startup because required collections are missing: ${missing.join(", ")}.`);
  }
  const live = process.env.ASSET_CUTOVER === target.bucket;
  if (live && (!target.url || !target.key)) throw new Error("Storage target is not configured");
  const assetBaseUrl = target.url ? { base: target.assetBaseUrl } : "";
  const localOnly = process.env.LOCAL_PREVIEW === "1";
  if (!localOnly) await ensureRuntimeIndexes(db);
  const readModel = createReadModel({ ...createReadRepositories(db), assetBaseUrl });
  const counters = createCounterService(createCounterRepositories(db, client));
  const characterRepository = createAdminCatalogRepository(db);
  const adminCatalog = createAdminCatalog({ repository: characterRepository, assetBaseUrl });
  const catalogImport = createCatalogImportService(db, client);
  const catalogBulk = createBulkCatalogService(db, client);
  const roster = createRosterService({ repository: createRosterRepository(db, client), assetBaseUrl, validateEquipmentAssets: async (game, paths) => {
    const available = (await assets.scan(game)).assets;
    if (paths.some((path) => !available.some((asset) => asset.kind === "weapon" && asset.ready && asset.storagePath === path))) throw Object.assign(new Error("invalid equipment image"), { status: 400 });
  } });
  const destination = createStorageInventory({ ...target, writable: live, manifestReferences: createManifestReferenceScanner(target) });
  if (typeof assetBaseUrl === "object") {
    attachWeaponLookup(assetBaseUrl, destination);
    void assetBaseUrl.refreshWeapons("gi");
  }
  const inventory = destination;
  const assets = createAssetsService({ inventory, characters: characterRepository, assetBaseUrl });
  const management = createManagementService({ repository: createManagementRepository(db) });
  const accounts = createAccountsService({ repository: createAccountsRepository(db) });
  const backup = createBackupService({ db, client });
  const publicService = createPublicService({ repository: createPublicRepository(db) });
  const staticRoot = integrated ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist") : "";
  const proxySetting = process.env.TRUST_PROXY || "";
  const trustProxy = /^\d+$/.test(proxySetting) ? Number(proxySetting) : (proxySetting || false);
  const securityCollection = db.collection("security_state", { writeConcern: { w: "majority", wtimeoutMS: 2000 } });
  await ensureIndex(securityCollection, { expiresAt: 1 }, { expireAfterSeconds: 0 });
  const securityStore = createSecurityStore(securityCollection);
  const threshold = Number(process.env.REGISTRATION_SPIKE_THRESHOLD || 50);
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 200) throw new Error("Invalid REGISTRATION_SPIKE_THRESHOLD");
  const registration = { enabled: process.env.REGISTRATION_ENABLED === "1", spikeThreshold: threshold, secret: process.env.TURNSTILE_SECRET_KEY || "", hostnames: (process.env.TURNSTILE_HOSTNAMES || "").split(",").map((value) => value.trim()).filter(Boolean) };
  obsStream = createObsStream(db);
  const app = createApp({ personalData: createPersonalData(db, client), obsStream, users: createUsersRepository(db.collection("users")), readModel, counters, adminCatalog, catalogImport, catalogBulk, roster, assets, management, accounts, backup, operations: createOperations(db, destination, live, target.bucket), publicService, sessionSecret: secret, sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 28800), bodyLimit: process.env.REQUEST_BODY_LIMIT || "2mb", staticRoot, complete: integrated, trustProxy, registration, securityStore, readiness: async () => {
    if (closing) throw new Error("Draining");
    if (staticRoot && !localOnly) await access(path.join(staticRoot, "index.html"));
    await db.collection("characters").findOne({}, { projection: { _id: 1 }, timeoutMS: 3000 });
  } });
  const host = integrated && !localOnly ? "0.0.0.0" : "127.0.0.1";
  server = app.listen(port, host, () => console.log(`[rebuild] listening on http://${host}:${port}`));
  if (process.env.RENDER_SERVICE_ID === "srv-d6tqavngi27c73drt8tg" && process.env.RENDER_GIT_BRANCH === "main") {
    const { reportServerError } = await import("./telemetry.mjs");
    reportServerError(new RangeError("Render deployment verification"));
  }
} catch (error) {
  await client.close();
  throw error;
}
async function shutdown() {
  if (closing) return;
  closing = true;
  obsStream?.close();
  const deadline = setTimeout(() => {
    console.error("shutdown_timeout");
    process.exit(1);
  }, drainMs);
  server.close(async error => {
    try {
      await Promise.all([client.close(), flushTelemetry()]);
      process.exitCode = error ? 1 : 0;
    } catch {
      console.error("database_close_failed");
      process.exitCode = 1;
    } finally { clearTimeout(deadline); }
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
