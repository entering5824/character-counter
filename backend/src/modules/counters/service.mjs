import { historyEvents } from "./events.mjs";
import { applyCustomMutation, customScoreEntries, isCustomKey, readCustomCounters } from "../../../../shared/counters/customCounters.js";
import { canonicalGameId as canonicalGame } from "../../../../shared/games/ids.js";

const SUMMARY = { win: "win", lose: "lose", noDoi: "x2", x2: "x2", noBa: "x3", x3: "x3", blas: "blas" };
const bounded = (value) => Number.isFinite(Number(value)) ? Math.max(0, Math.min(99999, Math.trunc(Number(value)))) : 0;
const slugify = (value) => String(value).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-+/g, "-");
const error = (status, message) => Object.assign(new Error(message), { status });
const validCounterId = (value) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value);

function normalizeClientSnapshot(input, game) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length > 50000) throw error(400, "invalid score snapshot");
  const summary = { win: bounded(input.win), lose: bounded(input.lose), x2: bounded(input.x2 ?? input.noDoi), x3: bounded(input.x3 ?? input.noBa) };
  if (game === "gi") summary.blas = bounded(input.blas);
  const characterScores = {};
  const equipmentScores = {};
  for (const [rawKey, value] of Object.entries(input)) {
    if (Object.hasOwn(SUMMARY, rawKey) || isCustomKey(rawKey) || ["standardHistory", "limitedHistory"].includes(rawKey)) continue;
    const equipment = rawKey.startsWith("eq:");
    const slug = slugify(equipment ? rawKey.slice(3) : rawKey);
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) (equipment ? equipmentScores : characterScores)[slug] = bounded(value);
  }
  function normalizeHistory(values, allowEquipment) {
    if (values === undefined) return [];
    if (!Array.isArray(values)) throw error(400, "invalid score history");
    return values.flatMap((value) => {
      const raw = String(value);
      const equipment = allowEquipment && raw.startsWith("eq:");
      const slug = slugify(equipment ? raw.slice(3) : raw);
      return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? [`${equipment ? "equipment" : "character"}:${slug}`] : [];
    });
  }
  return { summary, characterScores, equipmentScores, history: { standard: normalizeHistory(input.standardHistory, false), limited: normalizeHistory(input.limitedHistory, true) } };
}

export function createCounterService({ scores, characters }) {
  return {
    async listEvents({ userId, game: gameValue, counterId = "default", before = "", limit = "100" }) {
      const game = canonicalGame(gameValue);
      const pageSize = Number(limit);
      const [revision, sequence] = String(before).split(":").map(Number);
      if (!game || !validCounterId(counterId) || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 500 ||
          (before && (!/^\d+:\d+$/.test(before) || !Number.isSafeInteger(revision) || !Number.isSafeInteger(sequence)))) {
        throw error(400, "invalid event query");
      }
      const rows = await scores.listEvents({ userId, game, counterId }, before ? { revision, sequence } : null, pageSize + 1);
      const items = rows.slice(0, pageSize);
      const last = items.at(-1);
      return { items, next: rows.length > pageSize ? last.revision + ":" + last.sequence : null };
    },
    async getOrCreate({ userId, game: gameValue, counterId = "default" }) {
      const game = canonicalGame(gameValue);
      if (!game || !validCounterId(counterId)) throw error(400, "invalid counter scope");
      await scores.ensure(userId, game, counterId);
      const current = await scores.find(userId, game, counterId);
      if (!current) throw error(503, "counter is unavailable");
      return current;
    },
    async patchMain({ userId, game: gameValue, counterId = "default", scores: clientScores }) {
      const game = canonicalGame(gameValue);
      if (!game || !validCounterId(counterId)) throw error(400, "invalid counter scope");
      const { history, ...snapshot } = normalizeClientSnapshot(clientScores, game);
      const events = [{ kind: "reset", reason: "snapshot" }, ...historyEvents(history, "snapshot")];
      // Legacy snapshots do not own custom definitions or values. Preserve them.
      await scores.ensure(userId, game, counterId);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const current = await scores.find(userId, game, counterId);
        if (!current) continue;
        const saved = await scores.compareAndSwap(
          { userId, game, counterId, revision: current.revision },
          { $set: { ...snapshot, updatedAt: new Date() }, $inc: { revision: 1 } },
          { events },
        );
        if (saved) return saved;
      }
      throw error(409, "counter changed too frequently; retry the snapshot");
    },
    async reset({ userId, game: gameValue, counterId = "default", scope, keys = undefined, expectedRevision, clientMutationId }) {
      const game = canonicalGame(gameValue);
      if (!game || !validCounterId(counterId) || !["summary", "all", "selection"].includes(scope) || !Number.isInteger(expectedRevision) || expectedRevision < 0 || typeof clientMutationId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientMutationId)) throw error(400, "invalid reset request");
      await scores.ensure(userId, game, counterId);
      const current = await scores.find(userId, game, counterId);
      if (!current) throw error(409, "counter changed; reload before resetting");
      if (Number(current.revision || 0) !== expectedRevision) throw error(409, "counter changed; reload before resetting");
      if (await scores.acknowledged({ userId, game, counterId }, clientMutationId)) return scores.find(userId, game, counterId);
      const fields = { updatedAt: new Date() };
      if (scope !== "selection") {
        fields.summary = { win: 0, lose: 0, x2: 0, x3: 0, ...(game === "gi" ? { blas: 0 } : {}) };
        if (Array.isArray(current.customCounters)) fields.customCounters = current.customCounters.map(row=>({...row,value:0}));
      }
      const events = [];
      if (scope === "all") {
        Object.assign(fields, { characterScores: {}, equipmentScores: {} });
        events.push({ kind: "reset", reason: "all" });
      }
      if (scope === "selection") {
        if (!Array.isArray(keys) || !keys.length || keys.length > 50000) throw error(400, "invalid reset selection");
        const tokens = new Set();
        for (const key of keys) {
          if (typeof key !== "string" || !/^(?:eq:)?[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || Object.hasOwn(SUMMARY, key)) {
            throw error(400, "invalid reset key");
          }
          const equipment = key.startsWith("eq:");
          const slug = equipment ? key.slice(3) : key;
          const field = equipment ? "equipmentScores" : "characterScores";
          if (Object.hasOwn(current[field] ?? {}, slug)) fields[field + "." + slug] = 0;
          tokens.add((equipment ? "equipment:" : "character:") + slug);
        }
        events.push({ kind: "selection", entities: [...tokens] });
      }
      const update = { $set: fields, $inc: { revision: 1 } };
      const saved = await scores.compareAndSwap({ userId, game, counterId, revision: current.revision }, update, { clientMutationId, events });
      if (saved) return saved;
      throw error(409, "counter changed; reload before resetting");
    },
    async mutate({ userId, game: gameValue, counterId = "default", key, slug = undefined, entityType = undefined, delta, clientMutationId = undefined }) {
      const game = canonicalGame(gameValue);
      const rawKey = String(slug ?? key ?? "").trim();
      if (rawKey === "blas" && game !== "gi") throw error(400, "invalid counter for game");
      const amount = Number(delta);
      const custom = isCustomKey(rawKey);
      const type = entityType || (rawKey.startsWith("eq:") ? "equipment" : "character");
      const id = slugify(rawKey.startsWith("eq:") ? rawKey.slice(3) : rawKey);
      if (clientMutationId !== undefined && (typeof clientMutationId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientMutationId))) throw error(400, "invalid clientMutationId");
      if (!game || !validCounterId(counterId) || !Number.isInteger(amount) || amount === 0 || !["character", "equipment"].includes(type) || (!custom && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) throw error(400, "invalid counter mutation");
      await scores.ensure(userId, game, counterId);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const current = await scores.find(userId, game, counterId);
        if (!current) continue;
        if (clientMutationId && await scores.acknowledged({ userId, game, counterId }, clientMutationId)) return scores.find(userId, game, counterId);
        const summaryField = Object.hasOwn(SUMMARY, rawKey) ? SUMMARY[rawKey] : null;
        const character = !custom && !summaryField && type === "character" ? await characters.findActive(game, id) : null;
        if (!custom && !summaryField && type === "character" && !character) throw error(404, "character not found");
        const fields = { updatedAt: new Date() };
        const events = [];
        if (custom) {
          fields.customCounters = applyCustomMutation(readCustomCounters(customScoreEntries(current.customCounters)), rawKey, amount);
        } else if (summaryField) {
          fields[`summary.${summaryField}`] = bounded(bounded(current.summary?.[summaryField]) + amount);
        } else {
          const scoreField = type === "equipment" ? "equipmentScores" : "characterScores";
          const historyField = type === "equipment" || character.pool !== "standard" ? "limited" : "standard";
          const oldValue = bounded(current[scoreField]?.[id]);
          const newValue = bounded(oldValue + amount);
          fields[`${scoreField}.${id}`] = newValue;
          if (newValue !== oldValue) events.push({ kind: "pull", entity: type + ":" + id, pool: historyField, delta: newValue - oldValue });
        }
        const update = { $set: fields, $inc: { revision: 1 } };
        const saved = await scores.compareAndSwap({ userId, game, counterId, revision: current.revision }, update, { clientMutationId, events });
        if (saved) return saved;
        await new Promise((resolve) => setTimeout(resolve, 20 * (2 ** attempt) + Math.floor(Math.random() * 20)));
      }
      throw error(409, "counter changed too frequently; retry the mutation");
    },
  };
}
