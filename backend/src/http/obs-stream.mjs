import { canonicalGameId } from "../../../shared/games/ids.js";

// One change stream per process. Subscribers receive invalidations only.
export function createObsStream(db) {
  const clients = new Set();
  let stream;
  let ready = false;
  let failedAt = 0;
  let failures = 0;
  let stopped = false;
  function failed() {
    failedAt ||= Date.now();
    console.warn(JSON.stringify({ event: "obs_disconnected", failures: ++failures, subscribers: clients.size }));
    close();
  }

  function send(client, event) {
    if (!client.res.write("event: " + event + "\ndata: {}\n\n")) client.res.end();
  }
  function close() {
    const current = stream;
    stream = undefined;
    ready = false;
    for (const client of clients) client.res.end();
    clients.clear();
    if (current) void current.close().catch(() => console.warn("obs_close_failed"));
  }

  async function watch() {
    const cursor = db.watch([
      { $match: { "ns.coll": { $in: ["scores", "characters", "users"] } } },
      { $project: { "ns.coll": 1, operationType: 1, documentKey: 1, "fullDocument.game": 1,
        "fullDocument.userId": 1, "fullDocument.counterId": 1, "fullDocument.active": 1 } },
    ], { fullDocument: "updateLookup", maxAwaitTimeMS: 1000 });
    stream = cursor;
    try {
      while (stream === cursor && !cursor.closed) {
        const change = await cursor.tryNext();
        if (stream !== cursor) return;
        if (!ready) {
          ready = true;
          if (failedAt) {
            console.info(JSON.stringify({ event: "obs_recovered", failures, durationMs: Date.now() - failedAt }));
            failedAt = 0;
          }
          for (const client of clients) send(client, "ready");
        }
        if (!change) continue;
        const doc = change.fullDocument;
        for (const client of clients) {
          if (change.ns?.coll === "users") {
            if (String(change.documentKey?._id) === client.id && (!doc || doc.active === false)) client.res.end();
            continue;
          }
          if (doc && doc.game !== client.game) continue;
          if (doc && change.ns?.coll === "scores" &&
              (String(doc.userId) !== client.id || (doc.counterId ?? "default") !== client.counterId)) continue;
          send(client, "changed");
        }
      }
    } finally {
      if (stream === cursor) failed();
    }
  }

  async function subscribe(req, res, users) {
    const game = canonicalGameId(req.query.game);
    const owner = String(req.query.owner || "").trim();
    const counterId = String(req.query.counterId || "default");
    if (!game || !owner || owner.length > 80 || !/^[a-zA-Z0-9_-]{1,64}$/.test(counterId)) return res.sendStatus(400);
    const user = await users.findByUsername(owner);
    if (!user || user.active === false) return res.sendStatus(404);
    if (stopped || clients.size >= 500) return res.sendStatus(503);
    if (res.destroyed) return;
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const client = { id: String(user._id), game, counterId, res };
    clients.add(client);
    const timer = setInterval(() => { if (ready) send(client, "heartbeat"); }, 15000);
    res.once("close", () => {
      clearInterval(timer);
      clients.delete(client);
      if (!clients.size) close();
    });
    if (ready) send(client, "ready");
    if (!stream) void watch().catch(() => { if (!stream && clients.size) failed(); });
  }
  return { subscribe, degraded: () => Boolean(failedAt), close() { stopped = true; close(); } };
}
