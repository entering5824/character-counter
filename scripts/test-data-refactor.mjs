import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalGameId, gameIdAliases } from '../src/shared/lib/gameIds.js';
import { listStorageObjects } from '../server/services/storage-list.mjs';
import { createScoresService } from '../server/services/scores.service.mjs';
import { createCharactersService } from '../server/services/characters.service.mjs';
import { toCharacterViewModel } from '../src/shared/lib/assets.js';
import { readScoreSnapshot, writeScoreSnapshot } from '../src/shared/lib/scoreSnapshot.js';

test('game aliases and missing images remain compatible', () => {
  for (const [game, alias] of [['gi', 'genshin'], ['hsr', 'star-rail'], ['ww', 'wuwa'], ['zzz', 'zenless-zone-zero']]) {
    assert.equal(canonicalGameId(alias), game);
    assert.ok(gameIdAliases(game).includes(alias));
  }
  assert.equal(canonicalGameId('not-a-game'), null);
  assert.equal(toCharacterViewModel({ game: 'zzz', slug: 'missing', equipment: { slug: 'unknown' } }).image, null);
  assert.equal(toCharacterViewModel({ game: 'zzz', slug: 'missing', equipment: { slug: 'unknown' } }).equipment.image, null);
});

function scoresFixture() {
  const documents = new Map();
  const identity = (f) => `${f.userId}:${f.game}:${f.counterId}`;
  const apply = (target, path, value) => { const keys = path.split('.'), last = keys.pop(); let pointer = target; for (const k of keys) pointer = pointer[k] ??= {}; pointer[last] = value; };
  const repository = {
    async find(userId, game, counterId) { return structuredClone(documents.get(identity({ userId, game, counterId })) || null); },
    async upsert(filter, update) { const k = identity(filter); if (!documents.has(k)) documents.set(k, structuredClone(update.$setOnInsert)); return structuredClone(documents.get(k)); },
    async compareAndSwap(filter, update) {
      const current = documents.get(identity(filter));
      if (!current || current.revision !== filter.revision) return null;
      for (const [k, value] of Object.entries(update.$set || {})) apply(current, k, value);
      current.revision++;
      for (const [k, value] of Object.entries(update.$addToSet || {})) { current[k] ??= []; if (!current[k].includes(value)) current[k].push(value); }
      for (const [k, value] of Object.entries(update.$push || {})) { current[k] ??= []; current[k].push(value); }
      return structuredClone(current);
    },
  };
  return createScoresService(repository, { findBySlug: async () => ({ slug: 'hero', pool: 'limited' }) });
}
test('lost responses and concurrent retries commit exactly once, including history and mutation receipts', async () => {
  const service = scoresFixture();
  const input = { userId: 'alice', game: 'zzz', key: 'hero', delta: 1, clientMutationId: 'lost-response' };
  await service.mutate(input);
  const responses = await Promise.all([service.mutate(input), service.mutate(input), service.mutate(input)]);
  for (const score of responses) { assert.equal(score.characterScores.hero, 1); assert.equal(score.history.limited.length, 1); assert.equal(score.processedMutationIds.length, 1); }
  await assert.rejects(service.mutate({ ...input, delta: 2 }), /different payload/);
  const other = await service.mutate({ ...input, userId: 'bob' }); assert.equal(other.characterScores.hero, 1);
  const race = { ...input, clientMutationId: 'race' };
  await Promise.all([service.mutate(race), service.mutate(race)]);
  assert.equal((await service.get('alice', 'zzz')).characterScores.hero, 2);
});

test('editing equipment through CRUD and mapping preserves same-identity metadata and clears another weapon image', async () => {
  let character = { _id: '507f1f77bcf86cd799439011', game: 'zzz', slug: 'hero', name: 'Hero', revision: 0, signatureWeapon: { slug: 'sword', name: 'Sword', imagePath: 'sword.webp' } };
  const repository = { findById: async () => structuredClone(character), findBySlug: async () => null, findAllByGame: async () => [structuredClone(character)], updateById: async (_id, patch, expected) => { if (expected !== undefined && expected !== character.revision) return null; character = { ...character, ...patch, revision: character.revision + 1 }; return structuredClone(character); } };
  const service = createCharactersService(repository);
  await service.update(character._id, { equipment: { slug: 'sword', name: 'Renamed Sword' }, expectedRevision: 0 });
  assert.equal(character.signatureWeapon.imagePath, 'sword.webp');
  await service.patchEquipmentMapping('zzz', { operations: [{ character: 'hero', equipmentId: 'sword', operation: 'set' }] });
  assert.equal(character.signatureWeapon.imagePath, 'sword.webp');
  await service.patchEquipmentMapping('zzz', { operations: [{ character: 'hero', equipmentId: 'new-weapon', operation: 'set' }] });
  assert.equal(character.signatureWeapon.imagePath, null); assert.equal(character.signatureWeapon.slug, 'new-weapon');
});

test('score snapshots isolate account, canonical game and counter; never import ownerless legacy scores', () => {
  const data = new Map([['scores:zzz', JSON.stringify({ win: 999 })]]);
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const a = { owner: 'alice', game: 'zzz' }, b = { owner: 'bob', game: 'zzz' };
  assert.deepEqual(readScoreSnapshot(a, storage), {});
  writeScoreSnapshot(a, { win: 3 }, storage);
  assert.deepEqual(readScoreSnapshot(b, storage), {});
  assert.deepEqual(readScoreSnapshot({ ...a, counterId: 'other' }, storage), {});
  assert.deepEqual(readScoreSnapshot({ ...a, game: 'zenless-zone-zero' }, storage), { win: 3 });
});

test('malformed Storage response is rejected and can be retried', async () => {
  let requests = 0;
  const original = globalThis.fetch;
  globalThis.fetch = async () => { requests++; return Response.json({ error: 'not an array' }); };
  const config = { supabaseUrl: 'https://storage.example', supabaseBucket: 'bucket', supabaseServiceRoleKey: 'sb_secret_test' };
  try {
    await assert.rejects(listStorageObjects(config, 'assets/games/zzz/characters'), /Invalid Storage listing/);
    await assert.rejects(listStorageObjects(config, 'assets/games/zzz/characters'), /Invalid Storage listing/);
    assert.equal(requests, 2);
  } finally { globalThis.fetch = original; }
});
