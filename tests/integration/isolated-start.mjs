import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, readFile } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import assert from "node:assert/strict";
import { createBackupService } from "../../backend/src/modules/management/backup.mjs";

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
  console.log("PASS integrated entry point, health, readiness, API and SPA deep links");
  console.log("PASS isolated startup, indexes, legacy restore, checksum, cleanup dry-run/apply/rollback");
} finally {
  integrated?.kill();
  api?.kill();
  await client.close();
  mongo.kill();
}
