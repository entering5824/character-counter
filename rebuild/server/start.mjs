import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";
import { createApp } from "./app.mjs";
import { createUsersRepository } from "./auth/users-repository.mjs";
import { createReadRepositories } from "./read-repositories.mjs";
import { createReadModel } from "./read-model.mjs";
import { createCounterRepositories } from "./counters/repositories.mjs";
import { createCounterService } from "./counters/service.mjs";
import { createAdminCatalog, createAdminCatalogRepository } from "./catalog/admin-catalog.mjs";
import { createCatalogImportService } from "./catalog/import.mjs";
import { createBulkCatalogService } from "./catalog/bulk.mjs";
import { createRosterRepository, createRosterService } from "./roster/roster.mjs";
import { createStorageInventory, createAssetsService } from "./assets/assets.mjs";
import { createManifestReferenceScanner } from "./assets/manifests.mjs";
import { createManagementRepository, createManagementService } from "./management/management.mjs";
import { createAccountsRepository, createAccountsService } from "./management/accounts.mjs";
import { createBackupService } from "./management/backup.mjs";
import { createPublicRepository, createPublicService } from "./public/public.mjs";
import { ensureRuntimeIndexes } from "./indexes.mjs";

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
  const assetBaseUrl = process.env.REBUILD_ASSET_BASE_URL || (integrated ? process.env.VITE_ASSET_BASE_URL : "") || (storageUrl && storageBucket ? `${storageUrl}/storage/v1/object/public/${encodeURIComponent(storageBucket)}` : "");
  await ensureRuntimeIndexes(db);
  const readModel = createReadModel({ ...createReadRepositories(db), assetBaseUrl });
  const counters = createCounterService(createCounterRepositories(db));
  const characterRepository = createAdminCatalogRepository(db);
  const adminCatalog = createAdminCatalog({ repository: characterRepository, assetBaseUrl });
  const catalogImport = createCatalogImportService(db, client);
  const catalogBulk = createBulkCatalogService(db, client);
  const roster = createRosterService({ repository: createRosterRepository(db, client), assetBaseUrl });
  const storageKey = process.env.REBUILD_SUPABASE_SECRET_KEY || (integrated ? (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY) : "") || "";
  const inventory = createStorageInventory({ url: storageUrl, bucket: storageBucket, key: storageKey, assetBaseUrl, manifestReferences: createManifestReferenceScanner({ url: storageUrl, bucket: storageBucket, key: storageKey }) });
  const assets = createAssetsService({ inventory, characters: characterRepository, assetBaseUrl });
  const management = createManagementService({ repository: createManagementRepository(db) });
  const accounts = createAccountsService({ repository: createAccountsRepository(db) });
  const backup = createBackupService({ db, client });
  const publicService = createPublicService({ repository: createPublicRepository(db) });
  const staticRoot = integrated ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../dist") : "";
  const app = createApp({ users: createUsersRepository(db.collection("users")), readModel, counters, adminCatalog, catalogImport, catalogBulk, roster, assets, management, accounts, backup, publicService, sessionSecret: secret, bodyLimit: integrated ? "50mb" : "2mb", staticRoot, complete: integrated });
  server = app.listen(port, integrated ? "0.0.0.0" : "127.0.0.1", () => console.log(`[rebuild] ${integrated ? "integrated" : "incomplete test"} server listening on http://${integrated ? "0.0.0.0" : "127.0.0.1"}:${port}`));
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
