import assert from "node:assert/strict";
import fs from "node:fs";
import { ALLOWED_COLLECTIONS } from "../../backend/legacy/config.mjs";
import { ensureIndexes } from "../../backend/legacy/db.mjs";
import { assertConfig } from "../../backend/legacy/config.mjs";
import { createSessionToken, verifySessionToken } from "../../backend/legacy/auth.mjs";
import { createRollPoolsService } from "../../backend/legacy/services/roll-pools.service.mjs";
import { createScoresService, serializeScore } from "../../backend/legacy/services/scores.service.mjs";
import { normalizeSelected } from "../../frontend/src/shared/lib/scoreUtils.js";

const pkg = JSON.parse(
  fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);
assert.equal(pkg.scripts.start, "node backend/src/bootstrap.mjs");
assert.equal(pkg.scripts["start:legacy"], "node scripts/runtime/start-legacy.mjs");
const bootstrapSource = fs.readFileSync(new URL("../../backend/src/bootstrap.mjs", import.meta.url), "utf8");
assert.match(bootstrapSource, /LEGACY_BACKEND === "1"/);
assert.match(bootstrapSource, /REBUILD_BACKEND = "1"/);
assert.match(bootstrapSource, /\.\/start\.mjs/);
assert.equal(fs.existsSync(new URL("../../backend/legacy/index-v2.mjs", import.meta.url)), false);
assert.deepEqual([...ALLOWED_COLLECTIONS].sort(), ["characters", "scores", "users"]);
assert.throws(() => assertConfig({ mongodbUri: "mongodb://example", sessionSecret: "short" }), /SESSION_SECRET/);
const sessionSecret = process.env.SESSION_SECRET;
process.env.SESSION_SECRET = "a".repeat(32);
const session = verifySessionToken(createSessionToken({ username: "alice", sessionVersion: 2 }));
assert.equal(session?.sub, "alice");
assert.equal(session?.sv, 2);
if (sessionSecret === undefined) delete process.env.SESSION_SECRET;
else process.env.SESSION_SECRET = sessionSecret;

const createdIndexes = {};
const existingIndexes = {
  users: [{ key: { _id: 1 }, name: "_id_" }, { key: { username: 1 }, name: "username_1", unique: true }],
  characters: [{ key: { _id: 1 }, name: "_id_" }],
  scores: [{ key: { _id: 1 }, name: "_id_" }],
};
const indexDb = {
  collection(name) {
    return {
      aggregate: () => ({ next: async () => null }),
      listIndexes: () => ({ toArray: async () => existingIndexes[name] }),
      createIndexes: async (indexes) => { createdIndexes[name] = indexes; },
    };
  },
};
await ensureIndexes(indexDb);
assert.deepEqual(createdIndexes.users[0], { key: { active: 1, createdAt: 1 } });
assert.equal(createdIndexes.users.some((index) => "name" in index), false);
assert.equal(createdIndexes.characters.some((index) => "name" in index), false);
assert.equal(createdIndexes.scores.some((index) => "name" in index), false);

const files = fs.readdirSync(new URL("../../backend/legacy", import.meta.url), { recursive: true }).map((file) => String(file).replaceAll("\\", "/"));
for (const old of [
  "analytics.mjs",
  "events.mjs",
  "ops.mjs",
  "public-stats.mjs",
  "asset-upload.mjs",
  "index-v2.mjs",
]) {
  assert.equal(files.includes(old), false);
}

const indexSource = fs.readFileSync(new URL("../../backend/legacy/index.mjs", import.meta.url), "utf8");
const routeSource = files
  .filter((file) => file.startsWith("routes/") && file.endsWith(".routes.mjs"))
  .map((file) => fs.readFileSync(new URL(`../../backend/legacy/${file}`, import.meta.url), "utf8"))
  .join("\n");
assert.match(routeSource, /app\.post\("\/api\/counters\/mutate"/);
assert.match(routeSource, /app\.post\("\/api\/auth\/logout", requireUser/);
assert.match(routeSource, /app\.get\("\/api\/state", requireStateAccess/);
assert.doesNotMatch(indexSource, /\/api\/runtime\/diagnostics/);
assert.doesNotMatch(indexSource, /\/api\/admin\/ops\/metrics/);
assert.doesNotMatch(indexSource, /\/api\/admin\/audit\/export/);
assert.match(routeSource, /scoreSnapshotCount/);
assert.match(routeSource, /highestScoreAccounts/);
assert.match(routeSource, /rollPoolsService\.get\(game\)/);
assert.match(routeSource, /rollPoolsService\.replaceSelection/);
assert.match(indexSource, /const requirePrivateCapability/);
assert.match(routeSource, /app\.patch\("\/api\/admin\/equipment-links", requireCatalog/);
assert.match(indexSource, /setStaticCacheHeaders/);
assert.match(indexSource, /max-age=0, must-revalidate/);
assert.match(indexSource, /max-age=31536000, immutable/);
assert.match(indexSource, /express\.static\(DIST_DIR, \{ setHeaders: setStaticCacheHeaders \}\)/);

const swSource = fs.readFileSync(new URL("../../frontend/public/sw.js", import.meta.url), "utf8");
assert.match(swSource, /v8-single-app-shell/);
assert.match(swSource, /networkFirstAsset/);
assert.match(swSource, /fetch\(request, \{ cache: 'no-cache' \}\)/);

assert.deepEqual(
  normalizeSelected("zzz", ["ellen-joe", "astra-yao", "bad slug", "ellen-joe"]),
  ["ellen-joe", "astra-yao"],
);

const score = {
  userId: "user-1",
  game: "zzz",
  counterId: "default",
  summary: { win: 0, lose: 0, x2: 0, x3: 0 },
  characterScores: {},
  equipmentScores: {},
  history: { standard: [], limited: [] },
  revision: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const sharedSelection = serializeScore(
  {
    ...score,
    summary: { win: 7, lose: 3, x2: 2, x3: 1 },
  },
  ["aria", "grace"],
);
assert.deepEqual(sharedSelection.selected, ["aria", "grace"]);
assert.equal(sharedSelection.scores.win, 7);
assert.equal(sharedSelection.scores.lose, 3);

function setPath(target, path, value) {
  const parts = path.split(".");
  const last = parts.pop();
  let current = target;
  for (const part of parts) {
    current[part] ??= {};
    current = current[part];
  }
  current[last] = value;
}

const scoresRepository = {
  async find() {
    return structuredClone(score);
  },
  async upsert(_filter, update) {
    for (const [path, value] of Object.entries(update.$set || {})) {
      setPath(score, path, structuredClone(value));
    }
    for (const [path, value] of Object.entries(update.$inc || {})) {
      const parts = path.split(".");
      let current = score;
      for (const part of parts.slice(0, -1)) {
        current[part] ??= {};
        current = current[part];
      }
      const last = parts.at(-1);
      current[last] = Number(current[last] || 0) + Number(value);
    }
    return structuredClone(score);
  },
};

const characters = [
  { slug: "aria", pool: "limited", active: true },
  { slug: "grace", pool: "standard", active: true },
];
const charactersRepository = {
  async findCatalog() {
    return structuredClone(characters);
  },
  async findAllByGame() {
    return structuredClone(characters);
  },
  async findBySlug(_game, slug) {
    return characters.find((character) => character.slug === slug) || null;
  },
};

charactersRepository.replaceRoster = async (_game, requested, updatedBy) => {
  characters.forEach((character) => { character.rosterSelected = requested.includes(character.slug); character.rosterOrder = requested.indexOf(character.slug); character.rosterUpdatedBy = updatedBy; character.rosterUpdatedAt = new Date(); });
};
const rollPoolsService = createRollPoolsService(charactersRepository);
const savedPool = await rollPoolsService.replaceSelection(
  "zzz",
  ["grace", "aria", "unknown"],
  "hxrmtgenter",
);
assert.deepEqual(savedPool.limited, ["aria"]);
assert.deepEqual(savedPool.standard, ["grace"]);
assert.deepEqual(savedPool.selected, ["grace", "aria"]);
assert.equal(savedPool.updatedBy, "hxrmtgenter");
assert.deepEqual((await rollPoolsService.get("zzz")).selected, ["grace", "aria"]);

const service = createScoresService(scoresRepository, charactersRepository);
const mutationBase = { userId: "user-1", game: "zzz", counterId: "default" };

await service.mutate({ ...mutationBase, key: "win", delta: 2 });
assert.equal(score.summary.win, 2);

await service.mutate({ ...mutationBase, key: "noDoi", delta: 1 });
assert.equal(score.summary.x2, 1);

await service.mutate({ ...mutationBase, key: "grace", delta: 2 });
assert.equal(score.characterScores.grace, 2);
assert.deepEqual(score.history.standard, ["character:grace", "character:grace"]);

await service.mutate({ ...mutationBase, key: "grace", delta: -1 });
assert.equal(score.characterScores.grace, 1);
assert.deepEqual(score.history.standard, ["character:grace"]);

await service.mutate({ ...mutationBase, key: "aria", delta: 1 });
assert.equal(score.characterScores.aria, 1);
assert.deepEqual(score.history.limited, ["character:aria"]);

await service.mutate({ ...mutationBase, key: "eq:angel-in-the-shell", delta: 1 });
assert.equal(score.equipmentScores["angel-in-the-shell"], 1);
assert.deepEqual(score.history.limited, [
  "character:aria",
  "equipment:angel-in-the-shell",
]);

console.log("Backend contract OK.");
