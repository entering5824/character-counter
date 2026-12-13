import test from "node:test";
import assert from "node:assert/strict";
import { createCharactersService, serializeCharacter } from "../../../legacy/services/characters.service.mjs";
import { createRollPoolsService } from "../../../legacy/services/roll-pools.service.mjs";
import { serializeScore } from "../../../legacy/services/scores.service.mjs";
import { getConfig } from "../../../legacy/config.mjs";
import { characterView, createReadModel, scoreView } from "./read-model.mjs";
import { createSessionCodec } from "../auth/sessions.mjs";
import { createApp } from "../../app.mjs";

const characters = [
  { _id: "1", game: "gi", slug: "one", name: "One", active: true, pool: "limited", order: 1, imagePath: "assets/one icon.webp", signatureWeapon: { slug: "sword", name: "Sword", imagePath: "assets/sword.webp" }, rosterSelected: true, rosterOrder: 2, revision: 2, updatedAt: new Date("2025-01-01"), rosterUpdatedAt: new Date("2025-01-03"), rosterUpdatedBy: "admin" },
  { _id: "2", game: "gi", slug: "two", name: "Two", active: true, pool: "standard", order: 2, rosterSelected: true, rosterOrder: 1, revision: 1 },
  { _id: "3", game: "gi", slug: "hidden", name: "Hidden", active: false, pool: "limited", revision: 4 },
];
const score = { summary: { win: 7, lose: 2, x2: 1, x3: 0 }, characterScores: { one: 4 }, equipmentScores: { sword: 3 }, history: { standard: ["character:two"], limited: ["character:one", "equipment:sword"] }, revision: 5 };
const owner = { _id: "user-1", username: "alice", role: "user", sessionVersion: 0, active: true };
const other = { _id: "user-2", username: "bob", role: "user", sessionVersion: 0, active: true };
const secret = "test-session-secret-for-rebuild-only-12345";
const sortedDocs = [...characters].sort((a, b) => (a.order || 0) - (b.order || 0) || a.name.localeCompare(b.name));
const catalogDocs = characters.filter((doc) => doc.active).sort((a, b) => a.pool.localeCompare(b.pool) || a.order - b.order);
const readCharacters = {
  findCatalog: async (game, pool) => catalogDocs.filter((doc) => doc.game === game && (!pool || doc.pool === pool)),
  findAll: async (game) => sortedDocs.filter((doc) => doc.game === game),
};
const scores = { find: async (userId, game, counterId) => userId === owner._id && game === "gi" && counterId === "default" ? score : null };
const users = { findByUsername: async (name) => [owner, other].find((user) => user.username === name) || null };

test("read models match the existing catalog, score, and roster contracts", async () => {
  const config = getConfig();
  const base = config.assetBaseUrl || (config.supabaseUrl ? `${config.supabaseUrl}/storage/v1/object/public/${config.supabaseBucket}` : "");
  const repository = { findCatalog: readCharacters.findCatalog, findAllByGame: readCharacters.findAll };
  const legacyCharacters = createCharactersService(repository);
  const legacyPools = createRollPoolsService(repository);
  const model = createReadModel({ characters: readCharacters, scores, assetBaseUrl: base });
  for (const doc of characters) assert.deepEqual(characterView(doc, base), serializeCharacter(doc));
  assert.deepEqual(scoreView(score, ["two", "one"]), serializeScore(score, ["two", "one"]));
  assert.deepEqual(scoreView(null, []), serializeScore(null, []));
  assert.deepEqual(await model.catalog("genshin-impact"), await legacyCharacters.catalog("genshin-impact"));
  const [pool, mapping, actual] = await Promise.all([legacyPools.get("gi"), legacyCharacters.equipmentMapping("gi"), model.state({ owner, game: "gi", counterId: "default", authenticated: false })]);
  const main = serializeScore(score, pool.selected);
  assert.deepEqual(actual, { authenticated: false, owner: "alice", poolOwner: pool.updatedBy, main: { ...main, sharedPool: true, poolRevision: pool.revision, poolUpdatedAt: pool.updatedAt, characterEquipment: mapping.mapping, characterWEngines: mapping.mapping, equipmentRevision: mapping.revision, equipmentUpdatedAt: mapping.updatedAt }, count: { win: 7, lose: 2, x2: 1, x3: 0, text: "" } });
});

test("only the signed-in owner receives mutation acknowledgements for offline replay", async () => {
  const model = createReadModel({
    characters: readCharacters,
    scores: { find: async () => ({ ...score, acknowledgedMutationIds: ["fixture-counter-id"] }) },
  });
  const scope = { owner, game: "gi", counterId: "default" };
  const dashboard = await model.state({ ...scope, authenticated: true });
  const overlay = await model.state({ ...scope, authenticated: false });
  assert.deepEqual(dashboard.main.acknowledgedMutationIds, ["fixture-counter-id"]);
  assert.equal(Object.hasOwn(overlay.main, "acknowledgedMutationIds"), false);
  assert.deepEqual(overlay.main.scores, dashboard.main.scores);
});

test("HTTP read access preserves OBS owner scope and isolates signed-in accounts", async () => {
  const readModel = createReadModel({ characters: readCharacters, scores });
  const app = createApp({ users, readModel, sessionSecret: secret });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const catalog = await fetch(`${base}/api/characters?game=gi`);
    assert.equal(catalog.status, 200);
    assert.equal((await catalog.json()).limited[0].slug, "one");
    assert.equal((await fetch(`${base}/api/characters?game=invalid`)).status, 400);
    assert.equal((await fetch(`${base}/api/state?game=gi&owner=alice`)).status, 401);
    const obs = await fetch(`${base}/api/state?game=gi&owner=alice`, { headers: { "x-view": "obs" } });
    const body = await obs.json();
    assert.equal(obs.status, 200);
    assert.equal(body.authenticated, false);
    assert.deepEqual(body.main.selected, ["two", "one"]);
    assert.equal(body.main.scores["eq:sword"], 3);
    assert.equal((await fetch(`${base}/api/state?owner=missing`, { headers: { "x-view": "obs" } })).status, 404);
    const token = createSessionCodec({ secret, ttlSeconds: 28800 }).issue(other);
    const own = await fetch(`${base}/api/state?game=gi&owner=alice`, { headers: { authorization: `Bearer ${token}`, "x-view": "obs" } });
    const ownBody = await own.json();
    assert.equal(ownBody.owner, "bob");
    assert.equal(ownBody.main.scores.win, 0);
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});
