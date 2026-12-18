import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import assert from "node:assert/strict";
import { createBackupService } from "../../backend/src/modules/management/backup.mjs";
import { createSessionCodec } from "../../backend/src/modules/auth/sessions.mjs";

const dir = await mkdtemp(join(tmpdir(),"cc-test-"));
const port = 31000 + Math.floor(Math.random()*8000);
const host = "127.0.0.1:" + port;
const uri = "mongodb://" + host + "/?directConnection=true";
const dbName = "test_" + randomBytes(8).toString("hex");
const mongo = spawn(process.argv[2] || process.env.MONGOD_BINARY || "mongod", ["--bind_ip","127.0.0.1","--port",String(port),"--dbpath",dir,"--replSet","isolated","--logpath",join(dir,"mongo.log")], { windowsHide:true, stdio:"ignore" });
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
let api, integrated;
try {
  await Promise.race([client.connect(), once(mongo, "exit").then(() => { throw Error("Temporary mongod failed to start"); })]);
  const admin = client.db("admin");
  assert.equal((await admin.command({ getCmdLineOpts:1 })).parsed.storage.dbPath,dir);
  await admin.command({ replSetInitiate:{ _id:"isolated", members:[{ _id:0,host }] } });
  for (let i=0;i<100 && !(await admin.command({hello:1})).isWritablePrimary;i++) await new Promise(r=>setTimeout(r,100));
  const db = client.db(dbName);
  const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: tmpdir(), TMP: tmpdir(), DOTENV_CONFIG_PATH:join(dir,"empty"), REBUILD_MONGODB_URI:uri, REBUILD_MONGODB_DB:dbName, REBUILD_SESSION_SECRET:randomBytes(32).toString("hex"), REBUILD_PORT:String(port+1), REBUILD_BACKEND:"0", MIGRATION_URI:uri, MIGRATION_DB:dbName };
  api = spawn(process.execPath,[resolve("backend/src/start.mjs")],{cwd:dir,env,windowsHide:true,stdio:["ignore","pipe","inherit"]});
  await Promise.race([once(api.stdout,"data"),once(api,"exit").then(()=>{throw Error("Startup failed")})]);
  const names = async () => (await db.listCollections().toArray()).map(c=>c.name).sort();
  assert.deepEqual(await names(),["characters","scores","security_state","users"]);
  assert((await db.collection("scores").indexes()).some(i=>i.unique && Object.keys(i.key).join() === "userId,game,counterId"));
  await db.collection("users").insertOne({username:"fixture",role:"admin",active:true});
  const score = { userId:new ObjectId(),game:"zzz",counterId:"default",characterScores:{ historical:2 },equipmentScores:{ unknown:1 } };
  await db.collection("scores").insertOne(score);
  const service = createBackupService({db,client});
  const backup = JSON.parse(JSON.stringify(await service.exportRecords()));
  assert.equal((await service.previewRestore(backup)).warnings.length,1);
  await assert.rejects(service.previewRestore({...backup,sha256:"bad"}));
  await service.restoreRecords(backup,dbName);
  assert.deepEqual(await db.collection("scores").findOne(),score);
  await db.collection("app_meta").insertOne({fixture:true});
  const plan = join(dir,"plan.json");
  const run = mode => execFileSync(process.execPath,["scripts/migrations/migrate-minimal.mjs","cleanup",plan,mode],{env,windowsHide:true});
  run("dry-run");
  env.CONFIRM_DATABASE=dbName;
  env.APPROVED_PLAN_SHA256=createHash("sha256").update(await readFile(plan)).digest("hex");
  env.VERIFIED_BACKUP_SHA256=backup.sha256;
  run("apply");
  assert.deepEqual(await names(),["characters","scores","security_state","users"]);
  run("rollback");
  assert.equal(await db.collection("app_meta").countDocuments(),1);
  // Exercise Render's compatibility entry point against this replica only.
  // LOCAL_PREVIEW restricts the listener to loopback, after real index creation above.
  const origin = "http://127.0.0.1:" + (port + 2);
  integrated = spawn(process.execPath, [resolve("server/index.mjs")], {
    cwd: dir, windowsHide: true, stdio: ["ignore", "pipe", "inherit"],
    env: { ...env, LOCAL_PREVIEW: "1", REBUILD_PORT: String(port + 2) },
  });
  await Promise.race([once(integrated.stdout, "data"), once(integrated, "exit").then(() => { throw Error("Integrated startup failed"); })]);
  for (const path of ["/ready", "/health", "/api/characters?game=gi"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /json/);
  }
  const shell = await readFile(resolve("dist/index.html"), "utf8");
  for (const path of ["/", "/admin/gi/characters", "/obs/gi", "/login"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), shell);
  }
  assert.equal((await fetch(origin + "/api/nonexistent")).status, 404);
  assert.equal((await fetch(origin + "/admin.html")).status, 404);

  const accounts = db.collection("users");
  const oldDate = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);
  const oldAccount = { role: "user", active: true, createdAt: oldDate, updatedAt: oldDate, sessionVersion: 0 };
  const usernames = ["remove", "returning", "unselected", "scored", "legacy-scored", "string-scored", "former-admin", "suspended", "old-admin"];
  const users = Object.fromEntries(usernames.map((username) => [username, { ...oldAccount, username, _id: new ObjectId() }]));
  users.suspended.active = false;
  users["old-admin"].role = "admin";
  await accounts.insertMany(Object.values(users));
  await db.collection("scores").insertMany([
    { userId: users.scored._id, game: "gi", counterId: "default" },
    { userId: "legacy-scored", game: "gi", counterId: "default" },
    { userId: String(users["string-scored"]._id), game: "ww", counterId: "default" },
  ]);
  await db.collection("characters").insertOne({ game: "gi", slug: "cleanup-fixture", rosterUpdatedBy: "former-admin" });
  const codec = createSessionCodec({ secret: env.REBUILD_SESSION_SECRET, ttlSeconds: 28800 });
  const headersFor = (user) => ({ authorization: `Bearer ${codec.issue(user)}`, "content-type": "application/json" });
  const adminHeaders = headersFor(await accounts.findOne({ username: "fixture" }));
  const target = `${origin}/api/admin/users/inactive`;
  const selection = JSON.stringify({ ids: ["remove", "returning", "scored", "old-admin"].map((name) => String(users[name]._id)) });
  assert.equal((await fetch(target)).status, 401);
  assert.equal((await fetch(target, { method: "DELETE", headers: headersFor(users.scored), body: selection })).status, 403);
  const preview = await (await fetch(target, { headers: adminHeaders })).json();
  assert.deepEqual(preview.users.map((user) => user.username).sort(), ["remove", "returning", "unselected"]);
  assert.equal((await fetch(`${origin}/api/auth/session`, { headers: headersFor(users.returning) })).status, 200);
  assert.ok((await accounts.findOne({ username: "returning" })).lastActiveAt > oldDate);
  assert.equal((await fetch(target, { method: "DELETE", headers: adminHeaders, body: JSON.stringify({ ids: [{ $ne: null }] }) })).status, 400);
  const deleteAccounts = () => fetch(target, { method: "DELETE", headers: adminHeaders, body: selection }).then((response) => response.json());
  assert.deepEqual(await deleteAccounts(), { deleted: 1, skipped: 3 });
  assert.deepEqual(await deleteAccounts(), { deleted: 0, skipped: 4 });
  assert.equal(await accounts.countDocuments({ username: "remove" }), 0);
  assert.equal(await accounts.countDocuments({ username: { $in: ["returning", "unselected", "scored", "old-admin"] } }), 4);
  assert.equal((await fetch(`${origin}/api/admin/users`, { method: "POST", headers: adminHeaders, body: JSON.stringify({ username: "remove", password: "replacement-password" }) })).status, 201);
  assert.equal((await fetch(`${origin}/api/auth/session`, { headers: headersFor(users.remove) })).status, 401);
  console.log("PASS inactive account preview, authorization, activity recheck, data protection and session invalidation");
  console.log("PASS integrated entry point, health, readiness, API and SPA deep links");
  console.log("PASS isolated startup, indexes, legacy restore, checksum, cleanup dry-run/apply/rollback");
} finally {
  integrated?.kill();
  api?.kill();
  await client.close();
  mongo.kill();
}
