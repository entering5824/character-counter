import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalGameId, gameIdAliases } from '../../shared/games/ids.js';
import { listStorageObjects } from '../../backend/legacy/services/storage-list.mjs';
import { createCharactersService } from '../../backend/legacy/services/characters.service.mjs';
import { toCharacterViewModel } from '../../frontend/src/shared/lib/assets.js';
import { readScoreSnapshot, writeScoreSnapshot } from '../../frontend/src/shared/lib/scoreSnapshot.js';

test('game aliases and missing images remain compatible', () => {
  for (const [game, alias] of [['gi', 'genshin'], ['hsr', 'star-rail'], ['ww', 'wuwa'], ['zzz', 'zenless-zone-zero']]) {
    assert.equal(canonicalGameId(alias), game);
    assert.ok(gameIdAliases(game).includes(alias));
  }
  assert.equal(canonicalGameId('not-a-game'), null);
  assert.equal(toCharacterViewModel({ game: 'zzz', slug: 'missing', equipment: { slug: 'unknown' } }).image, null);
  assert.equal(toCharacterViewModel({ game: 'zzz', slug: 'missing', equipment: { slug: 'unknown' } }).equipment.image, null);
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
