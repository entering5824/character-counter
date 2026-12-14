import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { MongoClient, ObjectId } from "mongodb";
import { createSecurityStore, clientBucket } from "../../backend/src/modules/auth/security-store.mjs";
import { createApp } from "../../backend/src/app.mjs";

const dir = await mkdtemp(join(tmpdir(), "cc-security-test-"));
const port = 31000 + Math.floor(Math.random() * 8000);
const mongo = spawn(process.env.MONGOD_BINARY || "mongod", ["--bind_ip", "127.0.0.1", "--port", String(port), "--dbpath", dir, "--logpath", join(dir, "mongo.log")], { windowsHide: true, stdio: "ignore" });
const client = new MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`, { serverSelectionTimeoutMS: 10000 });
try {
  await Promise.race([client.connect(), once(mongo, "exit").then(() => { throw Error("isolated mongod failed"); })]);
  assert.equal((await client.db("admin").command({ getCmdLineOpts: 1 })).parsed.storage.dbPath, dir);
  const collection = client.db("security_test").collection("state");
  await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  const a = createSecurityStore(collection); const b = createSecurityStore(collection);
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? a : b).charge("test", "same", 5, 900000)));
  assert.equal(results.filter((r) => r.allowed).length, 5);
  const claims = await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? a : b).claimToken("one-time-secret")));
  assert.equal(claims.filter(Boolean).length, 1);
  const restarted = createSecurityStore(collection);
  assert.equal(await restarted.claimToken("one-time-secret"), false);
  assert.equal((await restarted.charge("test", "same", 5, 900000)).allowed, false);
  assert.equal(clientBucket("::ffff:192.0.2.1"), "192.0.2.1");
  assert.equal(clientBucket("2001:db8:abcd:1::2"), clientBucket("2001:db8:abcd:1::9"));
  assert.ok(!(await collection.find().toArray()).some((doc) => JSON.stringify(doc).includes("one-time-secret")));
  let inserted = 0;
  const startApp = async () => {
    const app = createApp({ users: {}, accounts: { async create() { inserted++; return { user: {} }; } }, sessionSecret: "test-session-secret-for-rebuild-only-12345", securityStore: createSecurityStore(collection), registration: { enabled: true, secret: "test", hostnames: ["example.test"], log: () => {}, verifyFetch: async () => ({ ok: true, json: async () => ({ success: true, action: "register", hostname: "example.test" }) }) } });
    return new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  };
  const one = await startApp(); const two = await startApp();
  const post = (server) => fetch(`http://127.0.0.1:${server.address().port}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "user1", password: "password123", turnstileToken: "shared-token" }) });
  try {
    const responses = await Promise.all([post(one), post(two)]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [201, 400]);
    assert.equal(inserted, 1);
    await new Promise((resolve) => one.close(resolve));
    const recreated = await startApp();
    try { assert.equal((await post(recreated)).status, 400); }
    finally { await new Promise((resolve) => recreated.close(resolve)); }
  } finally { if (one.listening) await new Promise((resolve) => one.close(resolve)); await new Promise((resolve) => two.close(resolve)); }
  const auditDb = client.db("audit_test");
  const candidateId = new ObjectId(); const scoreId = new ObjectId();
  await auditDb.collection("users").insertMany([{ _id: candidateId, username: "bro_example_1700000000", password: "must-not-appear-in-report", role: "user", createdAt: new Date(1700000000000) }, { username: "bro_admin_1700000000", role: "admin", createdAt: new Date(1700000000000) }]);
  await auditDb.collection("scores").insertOne({ _id: scoreId, userId: candidateId });
  const selection = join(dir, "selection.json"); await writeFile(selection, JSON.stringify([String(candidateId)]));
  const output = execFileSync(process.execPath, ["scripts/ops/audit-registration-spam.mjs", "--read-only", "--scan-all", "--manifest-ids", selection], { env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, MONGODB_URI: `mongodb://127.0.0.1:${port}/?directConnection=true`, MONGODB_DB: "audit_test", DOTENV_CONFIG_PATH: join(dir, "nonexistent") }, encoding: "utf8", windowsHide: true });
  assert.ok(!output.includes("must-not-appear-in-report"));
  const audit = JSON.parse(output);
  assert.equal(audit.cleanupManifest.status, "REVIEW_ONLY_NOT_EXECUTABLE");
  assert.deepEqual(audit.cleanupManifest.users[0].scoreIds, [String(scoreId)]);
  assert.equal(audit.candidates.find((row) => row.username.includes("admin")).protected, true);
  assert.equal(await auditDb.collection("users").countDocuments(), 2);
  console.log("PASS shared atomic limits, HTTP concurrent replay, recreated app, IPv6 /64 and token redaction");
  console.log("PASS read-only spam audit, owner review manifest, role protection and report redaction");
} finally {
  await client.close();
  mongo.kill();
  await once(mongo, "exit").catch(() => {});
  await rm(dir, { recursive: true, force: true });
}
