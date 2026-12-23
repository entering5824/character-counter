export const receiptLifetime = 30 * 86400000;
export const scopeOf = ({ userId, game, counterId = "default" }) => ({ userId, game, counterId });

export function historyEvents(history, kind) {
  const rows = [];
  for (const pool of ["standard", "limited"]) {
    const items = history?.[pool] ?? [];
    if (!Array.isArray(items)) throw Error("Malformed history");
    for (const entity of items) {
      if (typeof entity !== "string" || !entity) throw Error("Malformed history entry");
      const previous = rows.at(-1);
      if (previous?.entity === entity && previous.pool === pool && previous.delta < 99999) previous.delta++;
      else rows.push({ kind, entity, pool, delta: 1 });
    }
  }
  return rows;
}

// Newest first. Undo consumes the most recent matching pulls, even across batches.
export async function projectHistory(cursor) {
  const history = { standard: [], limited: [] };
  const removed = new Map();
  const cleared = new Set();
  for await (const event of cursor) {
    const { kind, entity, pool, delta } = event;
    if (kind === "reset") break;
    if (kind === "selection") {
      for (const token of event.entities) cleared.add(token);
      continue;
    }
    if (cleared.has(entity)) continue;
    if (!["standard", "limited"].includes(pool) || !Number.isSafeInteger(delta) || Math.abs(delta) > 99999) throw Error("Invalid pull event");
    const key = pool + "/" + entity;
    const remaining = delta - (removed.get(key) || 0);
    removed.set(key, Math.max(0, -remaining));
    for (let i = 0; i < remaining; i++) history[pool].push(entity);
  }
  history.standard.reverse();
  history.limited.reverse();
  return history;
}

export function legacyRows(score, now = new Date()) {
  const scope = scopeOf(score);
  const revision = score.revision ?? 0;
  const events = historyEvents(score.history, "import").map((event, sequence) =>
    ({ ...scope, ...event, revision, sequence, timestamp: null, importedAt: now }));
  const ids = score.acknowledgedMutationIds ?? [];
  if (!Array.isArray(ids) || ids.some(id => typeof id !== "string" || !id)) throw Error("Malformed receipt list");
  const receipts = [...new Set(ids)].map(clientMutationId => ({
    ...scope, clientMutationId, revision, expiresAt: new Date(now.getTime() + receiptLifetime),
  }));
  return { events, receipts };
}

export async function migrateScore(db, client, id) {
  return client.withSession(session => session.withTransaction(async () => {
    const scores = db.collection("scores");
    const score = await scores.findOne({ _id: id, "history.source": { $ne: "pull_events" } }, { session });
    if (!score) return false;
    const { events, receipts } = legacyRows(score);
    if (events.length) await db.collection("pull_events").insertMany(events, { session });
    if (receipts.length) await db.collection("mutation_receipts").insertMany(receipts, { session });
    await scores.updateOne({ _id: id }, {
      $set: { history: { source: "pull_events" }, counterId: score.counterId ?? "default" },
      $unset: { acknowledgedMutationIds: "" },
    }, { session });
    return true;
  }, { writeConcern: { w: "majority" } }));
}

export async function readScore(db, userId, game, counterId, authenticated = false) {
  const scope = { userId, game, counterId };
  // Public views only consume materialized counts. Avoid replaying the event log.
  if (!authenticated) return db.collection("scores").findOne(scope, {
    projection: { history: 0, acknowledgedMutationIds: 0 },
  });
  const score = await db.collection("scores").findOne(scope);
  if (score?.history?.source !== "pull_events") return score;
  const filter = { ...scope, revision: { $lte: score.revision ?? 0 } };
  const cursor = db.collection("pull_events").find(filter).sort({ revision: -1, sequence: -1 });
  score.history = await projectHistory(cursor);
  if (authenticated) {
    const receipts = await db.collection("mutation_receipts")
      .find({ ...filter, expiresAt: { $gt: new Date() } }, { projection: { clientMutationId: 1 } })
      .sort({ revision: -1 }).limit(5000).toArray();
    score.acknowledgedMutationIds = receipts.reverse().map(row => row.clientMutationId);
  }
  return score;
}
