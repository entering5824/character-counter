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
  assert.deepEqual(await names(),["characters","mutation_receipts","pull_events","scores","security_state","users"]);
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
  const run = mode => execFileSync(process.execPath,["scripts/ops/cleanup-collections.mjs","cleanup",plan,mode],{env,windowsHide:true});
  run("dry-run");
  env.CONFIRM_DATABASE=dbName;
  env.APPROVED_PLAN_SHA256=createHash("sha256").update(await readFile(plan)).digest("hex");
  env.VERIFIED_BACKUP_SHA256=backup.sha256;
  run("apply");
  assert.deepEqual(await names(),["characters","mutation_receipts","pull_events","scores","security_state","users"]);
  run("rollback");
  assert.equal(await db.collection("app_meta").countDocuments(),1);
  // Exercise snapshot export and restore against the disposable replica only.
  await db.collection("pull_events").insertMany(Array.from({ length: 302 }, (_, sequence) => ({
    userId: score.userId, game: "zzz", counterId: "drill", revision: 1, sequence, note: "x".repeat(1100)
  })));
  const snapshot = join(dir, "snapshot");
  const isolated = { ...env, MONGODB_URI: uri, MONGODB_DB: dbName, SUPABASE_URL: "https://storage.invalid", SUPABASE_SECRET_KEY: "fixture" };
  for (const [file, ...args] of [
    ["scripts/ops/migrate-indexes.mjs", dbName],
    ["scripts/backup/backup-data.mjs", snapshot],
    ["scripts/backup/restore-drill.mjs", snapshot, String(port)],
  ]) execFileSync(process.execPath, [resolve(file), ...args], { cwd: dir, env: isolated, windowsHide: true });
  await db.collection("pull_events").deleteMany({ counterId: "drill" });
  // Exercise Render's compatibility entry point against this replica only.
  // LOCAL_PREVIEW restricts the listener to loopback, after real index creation above.
  const origin = "http://127.0.0.1:" + (port + 2);
  integrated = spawn(process.execPath, [resolve("server/index.mjs")], {
    cwd: dir, windowsHide: true, stdio: ["ignore", "pipe", "inherit"],
    env: { ...env, LOCAL_PREVIEW: "1", RUNTIME_INDEX_MODE: "verify", REBUILD_PORT: String(port + 2) },
  });
  await Promise.race([once(integrated.stdout, "data"), once(integrated, "exit").then(() => { throw Error("Integrated startup failed"); })]);
  for (const path of ["/ready", "/status", "/health", "/api/characters?game=gi"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /json/);
  }
  const shell = await readFile(resolve("dist/index.html"), "utf8");
  const closedMarker = '<meta name="cc-registration" content="closed">';
  assert.ok(!shell.includes(closedMarker));
  for (const path of ["/", "/admin/gi/roster", "/obs/gi", "/login", "/register"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.ok(html.includes(closedMarker + "</head>"), path);
    assert.ok(html.includes('<div id="root">'));
    const script = shell.match(/<script[^>]*src="[^"]+"/)?.[0];
    assert.ok(script && html.includes(script));
    if (path === "/") assert.match(html, /<h1>.+?<\/h1>/);
    else {
      assert.equal(response.headers.get("x-robots-tag"), "noindex");
      assert.equal(html.replace(closedMarker, ""), shell, path);
    }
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
  const userId = (await accounts.findOne({ username: "fixture" }))._id;
  const scope = { userId, game: "gi", counterId: "default" };
  await db.command({ collMod: "scores", validator: { $jsonSchema: {
    bsonType: "object", required: ["history", "userId", "game", "counterId"],
  } }, validationLevel: "moderate" });
  const legacy = { ...scope, revision: 7, equipmentScores: { sword: 2 },
    history: { standard: [], limited: ["equipment:sword", "equipment:sword"] }, acknowledgedMutationIds: ["old"] };
  await db.collection("scores").insertOne(legacy);
  const migrate = mode => JSON.parse(execFileSync(process.execPath, ["scripts/ops/migrate-pull-events.mjs", mode, dbName],
    { env: { ...env, MONGODB_DB: dbName, MONGODB_URI: uri }, windowsHide: true, encoding: "utf8" }));
  assert.equal(migrate("--dry-run").migrated, 0);
  assert.ok((await db.collection("scores").findOne(scope)).history);
  assert.ok(migrate("--apply").migrated > 0);
  assert.equal(migrate("--apply").migrated, 0);
  assert.equal(await db.collection("pull_events").countDocuments(scope), 1);
  const stream = await fetch(origin + "/api/obs/events?owner=fixture&game=gi", { signal: AbortSignal.timeout(15000) });
  assert.match(stream.headers.get("content-type"), /event-stream/);
  const reader = stream.body.getReader();
  const read = async () => new TextDecoder().decode((await reader.read()).value);
  assert.match(await read(), /event: ready/);
  const mutate = async (clientMutationId, delta = 1) => {
    const response = await fetch(origin + "/api/counters/mutate", { method: "POST", headers: adminHeaders,
      body: JSON.stringify({ game: "gi", key: "eq:sword", clientMutationId, delta }) });
    assert.equal(response.status, 200);
    return response.json();
  };
  assert.equal((await mutate("old")).revision, 7);
  await Promise.all([mutate("one"), mutate("one")]);
  assert.match(await read(), /event: changed\ndata: \{\}/);
  await reader.cancel();
  assert.equal((await mutate("undo", -1)).revision, 9);
  const saved = await db.collection("scores").findOne(scope);
  assert.equal(saved.equipmentScores.sword, 2);
  assert.deepEqual(saved.history, { source: "pull_events" });
  assert.equal(saved.acknowledgedMutationIds, undefined);
  assert.equal(await db.collection("pull_events").countDocuments(scope), 3);
  assert.equal(await db.collection("mutation_receipts").countDocuments(scope), 3);
  const main = (await (await fetch(origin + "/api/state?game=gi", { headers: adminHeaders })).json()).main;
  assert.deepEqual(main.scores.limitedHistory, ["eq:sword", "eq:sword"]);
  assert.deepEqual(main.acknowledgedMutationIds, ["old", "one", "undo"]);
  const obs = (await (await fetch(origin + "/api/state?owner=fixture&game=gi", { headers: { "x-view": "obs" } })).json()).main;
  assert.equal(obs.acknowledgedMutationIds, undefined);
  assert.deepEqual(obs.scores, { ...main.scores, standardHistory: [], limitedHistory: [] });
  const eventsUrl = origin + "/api/counters/events?game=gi&limit=2";
  assert.equal((await fetch(eventsUrl)).status, 401);
  const firstPage = await (await fetch(eventsUrl, { headers: adminHeaders })).json();
  assert.deepEqual(firstPage.items.map(item => item.delta), [-1, 1]);
  assert.equal(firstPage.items[0].userId, undefined);
  assert.equal(firstPage.next, "8:0");
  const lastPage = await (await fetch(eventsUrl + "&before=" + firstPage.next, { headers: adminHeaders })).json();
  assert.equal(lastPage.items[0].timestamp, null);
  assert.equal(lastPage.next, null);
  const otherPage = await (await fetch(eventsUrl, { headers: headersFor(users.scored) })).json();
  assert.deepEqual(otherPage.items, []);
  const reset = await fetch(origin + "/api/counters/reset", { method: "POST", headers: adminHeaders,
    body: JSON.stringify({ game: "gi", scope: "all", clientMutationId: "clear", expectedRevision: 9 }) });
  assert.equal(reset.status, 200);
  const cleared = await (await fetch(origin + "/api/state?game=gi", { headers: adminHeaders })).json();
  assert.deepEqual(cleared.main.scores.limitedHistory, []);
  assert.equal(await db.collection("pull_events").countDocuments(scope), 4);
  // Isolate a valid application snapshot from the account-cleanup edge fixtures above.
  const exportDb = client.db(dbName + "_archive");
  const sourceUser = await accounts.findOne({ username: "fixture" });
  for (const name of ["characters", "users", "scores", "pull_events", "mutation_receipts"]) await exportDb.createCollection(name);
  await exportDb.collection("users").insertOne(sourceUser);
  for (const name of ["scores", "pull_events", "mutation_receipts"]) {
    await exportDb.collection(name).insertMany(await db.collection(name).find(scope).toArray());
  }
  const exportService = createBackupService({ db: exportDb, client });
  const archive = JSON.parse(JSON.stringify(await exportService.exportRecords()));
  assert.equal(archive.schemaVersion, 5);
  await exportService.restoreRecords(archive, exportDb.databaseName);
  assert.equal(await exportDb.collection("pull_events").countDocuments(scope), 4);
  assert.equal(await exportDb.collection("mutation_receipts").countDocuments(scope), 4);
  const self = await accounts.findOne({ username: "remove" });
  const selfHeaders = headersFor(self);
  const selfScope = { userId: self._id, game: "gi", counterId: "default" };
  const personal = origin + "/api/account";
  assert.equal((await fetch(personal + "/export")).status, 401);
  assert.equal((await fetch(origin + "/api/counters/mutate", { method: "POST", headers: selfHeaders,
    body: JSON.stringify({ game: "gi", key: "eq:sword", delta: 5, clientMutationId: "my-own" }) })).status, 200);
  const json = await fetch(personal + "/export?owner=fixture", { headers: selfHeaders });
  assert.match(json.headers.get("cache-control"), /no-store/);
  const data = await json.json();
  assert.equal(data.account.username, "remove");
  assert.equal(data.pull_events.length, 1);
  assert.equal(data.pull_events[0].delta, 5);
  assert.equal(data.mutation_receipts[0].clientMutationId, "my-own");
  assert.doesNotMatch(JSON.stringify(data), /credential|password|sessionEpoch|sessionVersion|scrypt-v1|token/i);
  const erase = (username, password, confirm = "DELETE", headers = selfHeaders) => fetch(personal, {
    method: "DELETE", headers, body: JSON.stringify({ username, password, confirm }),
  });
  assert.equal((await erase("fixture", "replacement-password")).status, 400);
  assert.equal((await erase("remove", "incorrect")).status, 403);
  assert.equal((await erase("remove", "replacement-password", "")).status, 400);
  assert.equal((await erase("remove", "replacement-password")).status, 204);
  assert.equal((await fetch(personal + "/export", { headers: selfHeaders })).status, 401);
  assert.equal(await accounts.countDocuments({ _id: self._id }), 0);
  for (const name of ["scores", "pull_events", "mutation_receipts"]) {
    assert.equal(await db.collection(name).countDocuments(selfScope), 0);
    assert.ok(await db.collection(name).countDocuments(scope));
  }
  console.log("PASS self-service export, confirmation, password check, deletion and isolation");
  console.log("PASS migration replay, receipts, concurrent duplicate writes, undo and SSE");
  console.log("PASS inactive account preview, authorization, activity recheck, data protection and session invalidation");
  console.log("PASS integrated entry point, health, readiness, API and SPA deep links");
  console.log("PASS isolated startup, indexes, legacy restore, checksum, cleanup dry-run/apply/rollback");
} finally {
  integrated?.kill();
  api?.kill();
  await client.close();
  mongo.kill();
}
