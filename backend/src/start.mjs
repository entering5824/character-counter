import { createOperations } from "./modules/management/operations.mjs";
import { attachWeaponLookup, catalogSource, targetConfig } from "./modules/assets/target.mjs";
import "dotenv/config";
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
const integrated = process.env.REBUILD_BACKEND === "1";
const uri = process.env.REBUILD_MONGODB_URI || (integrated ? process.env.MONGODB_URI : "");
const database = process.env.REBUILD_MONGODB_DB || (integrated ? (process.env.MONGODB_DB || "GachaCounter") : "");
const secret = process.env.REBUILD_SESSION_SECRET || (integrated ? process.env.SESSION_SECRET : "");
const port = Number(process.env.REBUILD_PORT || (integrated ? (process.env.PORT || 8787) : 8788));
if (!uri || !database || !secret || !Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Set REBUILD_MONGODB_URI, REBUILD_MONGODB_DB, REBUILD_SESSION_SECRET and a valid REBUILD_PORT.");
}
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
await client.connect();
let server;
try {
  const db = client.db(database);
  if (integrated) {
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    const missing = ["users", "characters", "scores"].filter((name) => !existing.has(name));
    if (missing.length) throw new Error(`Refusing integrated startup because required collections are missing: ${missing.join(", ")}.`);
  }
  const storageUrl = (process.env.REBUILD_SUPABASE_URL || (integrated ? process.env.VITE_SUPABASE_URL : "") || "").replace(/\/+$/, "");
  const storageBucket = process.env.REBUILD_SUPABASE_BUCKET || (integrated ? (process.env.VITE_SUPABASE_BUCKET || "GachaCounter") : "") || "";
  const target = targetConfig();
  const live = process.env.ASSET_CUTOVER === target.bucket;
  if (live && (!target.url || !target.key)) throw new Error("Storage target is not configured");
  const legacyBase = process.env.REBUILD_ASSET_BASE_URL || (integrated ? process.env.VITE_ASSET_BASE_URL : "") || (storageUrl && storageBucket ? `${storageUrl}/storage/v1/object/public/${encodeURIComponent(storageBucket)}` : "");
  const source = catalogSource(target, legacyBase);
  const assetBaseUrl = live ? { base: target.assetBaseUrl, fallback: "" } : source;
  const localOnly = process.env.LOCAL_PREVIEW === "1";
  if (!localOnly) await ensureRuntimeIndexes(db);
  const readModel = createReadModel({ ...createReadRepositories(db), assetBaseUrl });
  const counters = createCounterService(createCounterRepositories(db));
  const characterRepository = createAdminCatalogRepository(db);
  const adminCatalog = createAdminCatalog({ repository: characterRepository, assetBaseUrl });
  const catalogImport = createCatalogImportService(db, client);
  const catalogBulk = createBulkCatalogService(db, client);
  const roster = createRosterService({ repository: createRosterRepository(db, client), assetBaseUrl, validateEquipmentAssets: async (game, paths) => {
    const available = (await assets.scan(game)).assets;
    if (paths.some((path) => !available.some((asset) => asset.kind === "weapon" && asset.ready && asset.storagePath === path))) throw Object.assign(new Error("invalid equipment image"), { status: 400 });
  } });
  const storageKey = process.env.REBUILD_SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const destination = createStorageInventory({ ...target, writable: live, manifestReferences: createManifestReferenceScanner(target) });
  if (typeof assetBaseUrl === "object") {
    attachWeaponLookup(assetBaseUrl, destination);
    void assetBaseUrl.refreshWeapons("gi");
  }
  const inventory = live || source !== legacyBase ? destination : createStorageInventory({ url: storageUrl, bucket: storageBucket, key: storageKey, assetBaseUrl: legacyBase, manifestReferences: createManifestReferenceScanner({ url: storageUrl, bucket: storageBucket, key: storageKey }) });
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
  const app = createApp({ users: createUsersRepository(db.collection("users")), readModel, counters, adminCatalog, catalogImport, catalogBulk, roster, assets, management, accounts, backup, operations: createOperations(db, destination, live), publicService, sessionSecret: secret, sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 28800), bodyLimit: process.env.REQUEST_BODY_LIMIT || "2mb", staticRoot, complete: integrated, trustProxy, registration, securityStore, allowLegacyPasswords: process.env.ALLOW_LEGACY_PASSWORDS !== "0", readiness: () => db.command({ ping: 1 }, { timeoutMS: 3000 }) });
  const host = integrated && !localOnly ? "0.0.0.0" : "127.0.0.1";
  server = app.listen(port, host, () => console.log(`[rebuild] listening on http://${host}:${port}`));
} catch (error) {
  await client.close();
  throw error;
}
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  server.close(async () => { await client.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
