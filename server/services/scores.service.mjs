import { createSlug, isCanonicalSlug, normalizeGame } from "../utils/slug.mjs";
import { DEFAULT_COUNTER_ID, SCORE_ENTITY_TYPES } from "../terminology.mjs";
import { createHash } from 'node:crypto';

const SUMMARY_FIELDS = Object.freeze({
  win: "win",
  lose: "lose",
  noDoi: "x2",
  x2: "x2",
  noBa: "x3",
  x3: "x3",
});

function count(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? Math.max(0, Math.min(99999, Math.trunc(numeric)))
    : 0;
}

function createEmptyScore(userId, game, counterId = DEFAULT_COUNTER_ID) {
  const now = new Date();
  return {
    userId,
    game,
    counterId,
    summary: { win: 0, lose: 0, x2: 0, x3: 0 },
    characterScores: {},
    equipmentScores: {},
    history: { standard: [], limited: [] },
    revision: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function insertDefaults(defaults, update) {
  const blocked = new Set(
    [...Object.keys(update.$set || {}), ...Object.keys(update.$inc || {})]
      .map((key) => key.split(".")[0]),
  );
  return Object.fromEntries(
    Object.entries(defaults).filter(([key]) => !blocked.has(key)),
  );
}

function updateHistory(history, token, delta) {
  const next = Array.isArray(history) ? [...history] : [];
  if (delta > 0) return [...next, ...Array(delta).fill(token)];

  let remaining = -delta;
  for (let index = next.length - 1; index >= 0 && remaining > 0; index -= 1) {
    if (next[index] !== token) continue;
    next.splice(index, 1);
    remaining -= 1;
  }
  return next;
}

function fromClient(input = {}) {
  const summary = {
    win: count(input.win),
    lose: count(input.lose),
    x2: count(input.x2 ?? input.noDoi),
    x3: count(input.x3 ?? input.noBa),
  };
  const characterScores = {};
  const equipmentScores = {};

  for (const [rawKey, value] of Object.entries(input)) {
    if (["win", "lose", "x2", "x3", "noDoi", "noBa", "standardHistory", "limitedHistory"].includes(rawKey)) continue;
    const equipment = rawKey.startsWith("eq:");
    const slug = createSlug(equipment ? rawKey.slice(3) : rawKey);
    if (isCanonicalSlug(slug)) {
      (equipment ? equipmentScores : characterScores)[slug] = count(value);
    }
  }

  return {
    summary,
    characterScores,
    equipmentScores,
    history: {
      standard: Array.isArray(input.standardHistory)
        ? input.standardHistory.map((value) => `character:${createSlug(value)}`)
        : [],
      limited: Array.isArray(input.limitedHistory)
        ? input.limitedHistory.map((value) => (
          String(value).startsWith("eq:")
            ? `equipment:${createSlug(String(value).slice(3))}`
            : `character:${createSlug(value)}`
        ))
        : [],
    },
  };
}

export function serializeScore(doc, selected = []) {
  const score = doc || {
    summary: {},
    characterScores: {},
    equipmentScores: {},
    history: {},
  };

  return {
    selected: Array.isArray(selected) ? selected : [],
    scores: {
      win: count(score.summary?.win),
      lose: count(score.summary?.lose),
      noDoi: count(score.summary?.x2),
      noBa: count(score.summary?.x3),
      standardHistory: (score.history?.standard || [])
        .map((value) => String(value).replace(/^character:/, "")),
      limitedHistory: (score.history?.limited || [])
        .map((value) => String(value)
          .replace(/^equipment:/, "eq:")
          .replace(/^character:/, "")),
      ...(score.characterScores || {}),
      ...Object.fromEntries(
        Object.entries(score.equipmentScores || {})
          .map(([key, value]) => [`eq:${key}`, value]),
      ),
    },
    revision: Number(score.revision || 0),
    updatedAt: score.updatedAt || null,
  };
}

export function createScoresService(repository, charactersRepository) {
  async function getOrCreate(userId, gameValue, counterId = DEFAULT_COUNTER_ID) {
    const game = normalizeGame(gameValue);
    if (!game) {
      const error = new Error("invalid game");
      error.status = 400;
      throw error;
    }

    const existing = await repository.find(userId, game, counterId);
    if (existing) return existing;

    const doc = createEmptyScore(userId, game, counterId);
    try { return await repository.upsert({ userId, game, counterId }, { $setOnInsert: doc }); }
    catch (error) { if (error.code !== 11000) throw error; return repository.find(userId, game, counterId); }
  }

  async function get(userId, gameValue, counterId = DEFAULT_COUNTER_ID) {
    const game = normalizeGame(gameValue);
    if (!game) {
      const error = new Error("invalid game");
      error.status = 400;
      throw error;
    }
    return repository.get
      ? repository.get(userId, game, counterId)
      : repository.find(userId, game, counterId);
  }

  async function patchMain({ userId, game, counterId = DEFAULT_COUNTER_ID, scores }) {
    const now = new Date();
    const patch = { updatedAt: now };

    if (scores && typeof scores === "object") {
      Object.assign(patch, fromClient(scores));
    }

    const update = { $set: patch, $inc: { revision: 1 } };
    update.$setOnInsert = insertDefaults(createEmptyScore(userId, game, counterId), update);
    return repository.upsert({ userId, game, counterId }, update);
  }

  async function mutate({ userId, game: gameValue, counterId = "default", key, slug, entityType, delta, clientMutationId }) {
    const game = normalizeGame(gameValue);
    const rawKey = String(slug ?? key ?? "").trim();
    const numericDelta = Number(delta);
    if (clientMutationId !== undefined && (typeof clientMutationId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientMutationId))) throw Object.assign(new Error('invalid clientMutationId'), { status: 400 });

    if (!game || !Number.isInteger(numericDelta) || numericDelta === 0) {
      const error = new Error("invalid counter mutation");
      error.status = 400;
      throw error;
    }

    const summaryField = SUMMARY_FIELDS[rawKey];
    const type = entityType || (rawKey.startsWith("eq:") ? SCORE_ENTITY_TYPES.EQUIPMENT : SCORE_ENTITY_TYPES.CHARACTER);
    const canonical = createSlug(rawKey.startsWith("eq:") ? rawKey.slice(3) : rawKey);
    if (!Object.values(SCORE_ENTITY_TYPES).includes(type) || !isCanonicalSlug(canonical)) {
      const error = new Error("invalid counter mutation");
      error.status = 400;
      throw error;
    }

    const fingerprint = createHash('sha256').update(JSON.stringify([rawKey, type, numericDelta])).digest('hex');
    await getOrCreate(userId, game, counterId);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await get(userId, game, counterId);
      if (!current) continue;
      if (clientMutationId && current.processedMutationIds?.includes(clientMutationId)) {
        const receipt = current.mutationReceipts?.find((x) => x.id === clientMutationId);
        if (receipt && receipt.fingerprint !== fingerprint) throw Object.assign(new Error('mutation ID reused with a different payload'), { status: 409 });
        return current;
      }
      const character = !summaryField && type === SCORE_ENTITY_TYPES.CHARACTER ? await charactersRepository.findBySlug(game, canonical, true) : null;
      if (!summaryField && type === SCORE_ENTITY_TYPES.CHARACTER && !character) throw Object.assign(new Error('character not found'), { status: 404 });
      const now = new Date();
      let update;
      if (summaryField) {
        const currentValue = count(current.summary?.[summaryField]);
        update = { $set: { [`summary.${summaryField}`]: count(currentValue + numericDelta), updatedAt: now }, $inc: { revision: 1 } };
      } else {
        const scoreField = type === SCORE_ENTITY_TYPES.EQUIPMENT ? "equipmentScores" : "characterScores";
        const historyField = type === SCORE_ENTITY_TYPES.EQUIPMENT || character.pool !== "standard" ? "limited" : "standard";
        const historyToken = `${type}:${canonical}`;
        const currentValue = count(current[scoreField]?.[canonical]);
        const nextValue = count(currentValue + numericDelta);
        update = {
          $set: {
            [`${scoreField}.${canonical}`]: nextValue,
            [`history.${historyField}`]: updateHistory(current.history?.[historyField], historyToken, nextValue - currentValue),
            updatedAt: now,
          },
          $inc: { revision: 1 },
        };
      }
      if (clientMutationId) {
        // Receipt and counters commit together under the same revision guard.
        // Never evict IDs while an offline client can still retry them.
        update.$addToSet = { processedMutationIds: clientMutationId };
        update.$push = { mutationReceipts: { id: clientMutationId, fingerprint } };
      }
      const save = repository.compareAndSwap || repository.upsert;
      const saved = await save(
        { userId, game, counterId, revision: Number(current.revision || 0) },
        update,
      );
      if (saved) return saved;
      await new Promise((resolve) => setTimeout(resolve, 20 * (2 ** attempt) + Math.floor(Math.random() * 20)));
    }
    const error = new Error("counter changed too frequently; retry the mutation");
    error.status = 409;
    throw error;
  }

  return { getOrCreate, get, patchMain, mutate, aggregate: (pipeline) => repository.aggregate(pipeline) };
}
