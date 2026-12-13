import test from "node:test";
import assert from "node:assert/strict";
import { createCharactersService } from "../../backend/legacy/services/characters.service.mjs";
import { createRollPoolsService } from "../../backend/legacy/services/roll-pools.service.mjs";

test("reference services cache warm reads and invalidate writes", async () => {
  let catalogReads = 0;
  let mappingReads = 0;
  const character = { _id: "1", game: "zzz", slug: "aria", name: "Aria", pool: "limited", active: true, revision: 0 };
  const repository = {
    async findCatalog() { catalogReads += 1; return [character]; },
    async findAllByGame() { mappingReads += 1; return [character]; },
  };
  const service = createCharactersService(repository);
  await service.catalog("zzz");
  await service.catalog("zzz");
  await service.equipmentMapping("zzz");
  await service.equipmentMapping("zzz");
  assert.equal(catalogReads, 1);
  assert.equal(mappingReads, 1);
  service.invalidate("zzz");
  await service.catalog("zzz");
  await service.equipmentMapping("zzz");
  assert.equal(catalogReads, 2);
  assert.equal(mappingReads, 2);

  const beforePool = mappingReads;
  const pools = createRollPoolsService(repository);
  await pools.get("zzz");
  await pools.get("zzz");
  assert.equal(mappingReads, beforePool + 2);
});
