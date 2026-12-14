// Read-only triage: pattern matches are leads, never proof of abuse.
import "dotenv/config";
import { MongoClient } from "mongodb";
import { readFile } from "node:fs/promises";

if (!process.argv.includes("--read-only") || !process.env.MONGODB_URI || !process.env.MONGODB_DB) throw new Error("Requires --read-only, MONGODB_URI and MONGODB_DB; this script never deletes data.");
const client = new MongoClient(process.env.MONGODB_URI, { appName: "registration-spam-read-only-audit", serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB);
  const collections = (await db.listCollections({}, { nameOnly: true }).toArray()).map((row) => row.name);
  const allowIndex = process.argv.indexOf("--allowlist");
  const allowlist = new Set(allowIndex >= 0 ? JSON.parse(await readFile(process.argv[allowIndex + 1], "utf8")) : []);
  const matches = await db.collection("users").find({ username: /^bro_[A-Za-z0-9]+_\d{10}$/ }, { projection: { username: 1, createdAt: 1, updatedAt: 1, role: 1, active: 1 } }).toArray();
  const rows = [];
  for (const user of matches) {
    const scores = collections.includes("scores") ? await db.collection("scores").find({ userId: { $in: [user.username, user._id, String(user._id)] } }, { projection: { _id: 1, userId: 1 } }).toArray() : [];
    const embeddedMs = Number(user.username.split("_").at(-1)) * 1000;
    const createdMs = user.createdAt ? new Date(user.createdAt).getTime() : NaN;
    const closeTimestamp = Number.isFinite(createdMs) && Math.abs(createdMs - embeddedMs) <= 300000;
    const protectedAccount = user.role !== "user" || allowlist.has(user.username) || allowlist.has(String(user._id));
    rows.push({ id: String(user._id), username: user.username, createdAt: user.createdAt, updatedAt: user.updatedAt, role: user.role, active: user.active, embeddedTimestamp: new Date(embeddedMs).toISOString(), timestampDifferenceSeconds: Number.isFinite(createdMs) ? Math.round((createdMs - embeddedMs) / 1000) : null, timestampClose: closeTimestamp, protected: protectedAccount, scoreIds: scores.map((score) => String(score._id)), references: {}, sameMinuteCount: 0 });
  }
  for (const row of rows) row.sameMinuteCount = rows.filter((other) => Math.floor(Date.parse(other.createdAt) / 60000) === Math.floor(Date.parse(row.createdAt) / 60000)).length;
  if (process.argv.includes("--scan-all")) {
    const index = new Map(rows.flatMap((row) => [[row.id, row], [row.username, row]]));
    function visit(value, found) {
      if (value == null) return;
      if (typeof value === "string") { if (index.has(value)) found.add(index.get(value)); return; }
      if (value?._bsontype === "ObjectId") { if (index.has(String(value))) found.add(index.get(String(value))); return; }
      if (Array.isArray(value)) { for (const item of value) visit(item, found); return; }
      if (typeof value === "object" && !(value instanceof Date)) for (const [key, item] of Object.entries(value)) if (!["password", "credential", "token"].includes(key)) visit(item, found);
    }
    for (const name of collections.filter((name) => !name.startsWith("system."))) {
      for await (const doc of db.collection(name).find({}, { projection: { password: 0, credential: 0 } })) {
        const found = new Set(); visit(doc, found);
        for (const row of found) {
          if (name === "users" && String(doc._id) === row.id) continue;
          (row.references[name] ||= []).push(String(doc._id));
        }
      }
    }
  }
  let cleanupManifest = null;
  const manifestIndex = process.argv.indexOf("--manifest-ids");
  if (manifestIndex >= 0) {
    if (!process.argv.includes("--scan-all")) throw Error("Manifest requires --scan-all");
    const selected = JSON.parse(await readFile(process.argv[manifestIndex + 1], "utf8"));
    if (!Array.isArray(selected) || selected.some((id) => typeof id !== "string") || new Set(selected).size !== selected.length) throw Error("Manifest selection must be an array of unique user IDs");
    const selectedRows = selected.map((id) => rows.find((row) => row.id === id));
    if (selectedRows.some((row) => !row || row.protected)) throw Error("Selection contains missing or protected accounts");
    cleanupManifest = { status: "REVIEW_ONLY_NOT_EXECUTABLE", database: db.databaseName, users: selectedRows.map((row) => ({ id: row.id, username: row.username, scoreIds: row.scoreIds, references: row.references })), limitations: ["Manual relationship and ownership review required", "Backup, owner approval and an executable cleanup tool are required"] };
  }
  console.log(JSON.stringify({ generatedAt: new Date().toISOString(), collections, scannedAllCollections: process.argv.includes("--scan-all"), candidateCount: rows.length, candidates: rows, cleanupManifest, warning: "Evidence is not proof of spam. Reference scan matches exact scalar values only; external, derived and omitted sensitive fields need manual review. No deletion is supported." }, null, 2));
} finally { await client.close(); }
