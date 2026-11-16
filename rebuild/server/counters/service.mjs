import { createHash } from "node:crypto";
import { canonicalGame } from "../read-model.mjs";

const SUMMARY = { win: "win", lose: "lose", noDoi: "x2", x2: "x2", noBa: "x3", x3: "x3" };
const bounded = (value) => Number.isFinite(Number(value)) ? Math.max(0, Math.min(99999, Math.trunc(Number(value)))) : 0;
const slugify = (value) => String(value).normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-+/g, "-");
const error = (status, message) => Object.assign(new Error(message), { status });
const validCounterId = (value) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value);

function normalizeClientSnapshot(input) {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length > 50000) throw error(400, "invalid score snapshot");
  const summary = { win: bounded(input.win), lose: bounded(input.lose), x2: bounded(input.x2 ?? input.noDoi), x3: bounded(input.x3 ?? input.noBa) };
  const characterScores = {};
  const equipmentScores = {};
  for (const [rawKey, value] of Object.entries(input)) {
    if (["win", "lose", "x2", "x3", "noDoi", "noBa", "standardHistory", "limitedHistory"].includes(rawKey)) continue;
    const equipment = rawKey.startsWith("eq:");
    const slug = slugify(equipment ? rawKey.slice(3) : rawKey);
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) (equipment ? equipmentScores : characterScores)[slug] = bounded(value);
  }
  function normalizeHistory(values, allowEquipment) {
    if (values === undefined) return [];
    if (!Array.isArray(values) || values.length > 50000) throw error(400, "invalid score history");
    return values.flatMap((value) => {
      const raw = String(value);
      const equipment = allowEquipment && raw.startsWith("eq:");
      const slug = slugify(equipment ? raw.slice(3) : raw);
      return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? [`${equipment ? "equipment" : "character"}:${slug}`] : [];
    });
  }
  return { summary, characterScores, equipmentScores, history: { standard: normalizeHistory(input.standardHistory, false), limited: normalizeHistory(input.limitedHistory, true) } };
}

function historyAfter(history, token, difference) {
  const result = Array.isArray(history) ? [...history] : [];
  if (difference > 0) return result.concat(Array(difference).fill(token));
  let remaining = -difference;
  for (let index = result.length - 1; index >= 0 && remaining > 0; index -= 1) {
    if (result[index] === token) { result.splice(index, 1); remaining -= 1; }
  }
  return result;
}

export function createCounterService({ scores, characters }) {
  return {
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
      const snapshot = normalizeClientSnapshot(clientScores);
      await scores.ensure(userId, game, counterId);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const current = await scores.find(userId, game, counterId);
        if (!current) continue;
        const saved = await scores.compareAndSwap(
          { userId, game, counterId, revision: current.revision },
          { $set: { ...snapshot, updatedAt: new Date() }, $inc: { revision: 1 } },
        );
        if (saved) return saved;
      }
      throw error(409, "counter changed too frequently; retry the snapshot");
    },
    async reset({ userId, game: gameValue, counterId = "default", scope, expectedRevision, clientMutationId }) {
      const game = canonicalGame(gameValue);
      if (!game || !validCounterId(counterId) || !["summary", "all"].includes(scope) || !Number.isInteger(expectedRevision) || expectedRevision < 0 || typeof clientMutationId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientMutationId)) throw error(400, "invalid reset request");
      const fingerprint = createHash("sha256").update(JSON.stringify(["reset", scope, expectedRevision])).digest("hex");
      await scores.ensure(userId, game, counterId);
      const current = await scores.find(userId, game, counterId);
      if (!current) throw error(409, "counter changed; reload before resetting");
      if (current.processedMutationIds?.includes(clientMutationId)) {
        const receipt = current.mutationReceipts?.find((item) => item.id === clientMutationId);
        if (!receipt || receipt.fingerprint !== fingerprint) throw error(409, "mutation ID reused with a different payload");
        return current;
      }
      if (Number(current.revision || 0) !== expectedRevision) throw error(409, "counter changed; reload before resetting");
      const fields = { summary: { win: 0, lose: 0, x2: 0, x3: 0 }, updatedAt: new Date() };
      if (scope === "all") Object.assign(fields, { characterScores: {}, equipmentScores: {}, history: { standard: [], limited: [] } });
      const update = { $set: fields, $inc: { revision: 1 }, $addToSet: { processedMutationIds: clientMutationId }, $push: { mutationReceipts: { id: clientMutationId, fingerprint } } };
      const saved = await scores.compareAndSwap({ userId, game, counterId, revision: current.revision }, update);
      if (saved) return saved;
      // A competing retry may have completed the same request while we wrote.
      const latest = await scores.find(userId, game, counterId);
      const receipt = latest?.mutationReceipts?.find((item) => item.id === clientMutationId);
      if (receipt?.fingerprint === fingerprint) return latest;
      throw error(409, "counter changed; reload before resetting");
    },
    async mutate({ userId, game: gameValue, counterId = "default", key, slug, entityType, delta, clientMutationId }) {
      const game = canonicalGame(gameValue);
      const rawKey = String(slug ?? key ?? "").trim();
      const amount = Number(delta);
      const type = entityType || (rawKey.startsWith("eq:") ? "equipment" : "character");
      const id = slugify(rawKey.startsWith("eq:") ? rawKey.slice(3) : rawKey);
      if (clientMutationId !== undefined && (typeof clientMutationId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(clientMutationId))) throw error(400, "invalid clientMutationId");
      if (!game || !validCounterId(counterId) || !Number.isInteger(amount) || amount === 0 || !["character", "equipment"].includes(type) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw error(400, "invalid counter mutation");
      const fingerprint = createHash("sha256").update(JSON.stringify([rawKey, type, amount])).digest("hex");
      await scores.ensure(userId, game, counterId);
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const current = await scores.find(userId, game, counterId);
        if (!current) continue;
        if (clientMutationId && current.processedMutationIds?.includes(clientMutationId)) {
          const receipt = current.mutationReceipts?.find((item) => item.id === clientMutationId);
          if (receipt && receipt.fingerprint !== fingerprint) throw error(409, "mutation ID reused with a different payload");
          return current;
        }
        const summaryField = Object.hasOwn(SUMMARY, rawKey) ? SUMMARY[rawKey] : null;
        const character = !summaryField && type === "character" ? await characters.findActive(game, id) : null;
        if (!summaryField && type === "character" && !character) throw error(404, "character not found");
        const fields = { updatedAt: new Date() };
        if (summaryField) {
          fields[`summary.${summaryField}`] = bounded(bounded(current.summary?.[summaryField]) + amount);
        } else {
          const scoreField = type === "equipment" ? "equipmentScores" : "characterScores";
          const historyField = type === "equipment" || character.pool !== "standard" ? "limited" : "standard";
          const oldValue = bounded(current[scoreField]?.[id]);
          const newValue = bounded(oldValue + amount);
          fields[`${scoreField}.${id}`] = newValue;
          fields[`history.${historyField}`] = historyAfter(current.history?.[historyField], `${type}:${id}`, newValue - oldValue);
        }
        const update = { $set: fields, $inc: { revision: 1 } };
        if (clientMutationId) {
          update.$addToSet = { processedMutationIds: clientMutationId };
          update.$push = { mutationReceipts: { id: clientMutationId, fingerprint } };
        }
        const saved = await scores.compareAndSwap({ userId, game, counterId, revision: current.revision }, update);
        if (saved) return saved;
        await new Promise((resolve) => setTimeout(resolve, 20 * (2 ** attempt) + Math.floor(Math.random() * 20)));
      }
      throw error(409, "counter changed too frequently; retry the mutation");
    },
  };
}
