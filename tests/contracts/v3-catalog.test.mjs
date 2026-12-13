import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createCharactersService, serializeCharacter } from "../../backend/legacy/services/characters.service.mjs";
import { registerCatalogRoutes } from "../../backend/legacy/routes/catalog.routes.mjs";
import { restrictCollections } from "../../backend/legacy/db.mjs";
import { createCharactersRepository } from "../../backend/legacy/repositories/characters.repository.mjs";
import { createScoresRepository } from "../../backend/legacy/repositories/scores.repository.mjs";
import { createUsersRepository } from "../../backend/legacy/repositories/users.repository.mjs";

test("runtime database boundary rejects collections outside the V3 schema", () => {
  const accessed = [];
  const db = restrictCollections({ collection(name) { accessed.push(name); return {}; } });
  createCharactersRepository(db);
  createScoresRepository(db);
  createUsersRepository(db);
  assert.deepEqual(accessed, ["characters", "scores", "users"]);
  assert.throws(() => db.collection("weapons"), /not allowed/);
  assert.deepEqual(accessed, ["characters", "scores", "users"]);
});

test("catalog API serves all four games with null image placeholders", async () => {
  const games = ["gi", "hsr", "ww", "zzz"];
  const repository = {
    findCatalog: async (game) => [{ _id: game, game, slug: `${game}-hero`, name: "Hero", pool: "limited", active: true, imagePath: null, signatureWeapon: { slug: "weapon", name: "Weapon", imagePath: null } }],
  };
  const service = createCharactersService(repository);
  const app = express();
  const pass = (_req, _res, next) => next();
  registerCatalogRoutes({ app, runtime: { charactersService: service }, asyncRoute: (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next), requirePrivateCapability: () => pass, gameFrom: () => "gi" });
  const server = await new Promise((resolve) => { const instance = app.listen(0, "127.0.0.1", () => resolve(instance)); });
  try {
    for (const game of games) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/characters?game=${game}`);
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.game, game);
      assert.equal(body.limited[0].image, null);
      assert.equal(body.limited[0].equipment.image, null);
    }
  } finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
});

test("character with no signature weapon serializes without equipment", () => {
  const item = serializeCharacter({ _id: "1", game: "gi", slug: "hero", name: "Hero", imagePath: null, signatureWeapon: null });
  assert.equal(item.image, null);
  assert.equal(item.equipment, null);
});
