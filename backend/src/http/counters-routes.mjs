import { serializeUser } from "../modules/auth/sessions.mjs";
import { canonicalGameId as canonicalGame } from "../../../shared/games/ids.js";

export function registerCountersRoutes(app, { readModel, counters, roster, users, resolveUser, requireUser }) {
  if (readModel) {
    app.get("/api/characters", async (req, res, next) => {
      try { res.json(await readModel.catalog(req.query.game || req.headers["x-game"] || "zzz", req.query.poolType)); } catch (error) { next(error); }
    });
    app.get("/api/state", async (req, res, next) => {
      try {
        const user = await resolveUser(req);
        const requestedOwner = String(req.headers["x-owner"] || req.query.owner || "").trim();
        if (!user && !(req.headers["x-view"] === "obs" && requestedOwner)) return res.status(401).json({ error: "authentication required" });
        const owner = user || await users.findByUsername(requestedOwner);
        if (!owner || owner.active === false) return res.status(404).json({ error: "profile not found" });
        const game = canonicalGame(req.headers["x-game"] || req.query.game) || "zzz";
        const counterId = String(req.query.counterId || "default");
        res.json(await readModel.state({ owner, game, counterId, authenticated: Boolean(user) }));
      } catch (error) { next(error); }
    });
  }
  if (counters) {
    app.get("/api/counters/events", requireUser, async (req, res, next) => {
      try {
        res.json(await counters.listEvents({
          userId: req.user._id, game: req.headers["x-game"] || req.query.game || "zzz",
          counterId: String(req.query.counterId ?? "default"), before: String(req.query.before ?? ""),
          limit: String(req.query.limit ?? "100"),
        }));
      } catch (error) { next(error); }
    });
    if (roster) app.patch("/api/main", requireUser, async (req, res, next) => {
      try {
        const game = canonicalGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz";
        const counterId = String(req.body?.counterId || "default");
        let pool = null;
        if (req.body?.selected !== undefined) {
          if (!Array.isArray(req.body.selected)) return res.status(400).json({ error: "invalid roster selection" });
          if (!serializeUser(req.user).privateCapabilities.settings) return res.status(403).json({ error: "permission denied" });
          if (!Number.isSafeInteger(req.body.expectedPoolRevision) || req.body.expectedPoolRevision < 0) return res.status(400).json({ error: "expectedPoolRevision is required" });
          pool = await roster.replace(game, req.body.selected, req.user.username, req.body?.expectedPoolRevision);
        }
        const score = req.body?.scores !== undefined
          ? await counters.patchMain({ userId: req.user._id, game, counterId, scores: req.body.scores })
          : await counters.getOrCreate({ userId: req.user._id, game, counterId });
        res.json({ ok: true, revision: score.revision, updatedAt: score.updatedAt, poolRevision: pool?.revision ?? null, poolUpdatedAt: pool?.updatedAt ?? null });
      } catch (error) { next(error); }
    });
    app.post("/api/counters/reset", requireUser, async (req, res, next) => {
      try {
        if (req.body?.owner && String(req.body.owner).toLowerCase() !== req.user.username.toLowerCase()) return res.status(409).json({ error: "account changed; retry from the correct account" });
        const game = canonicalGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz";
        const score = await counters.reset({ userId: req.user._id, game, counterId: String(req.body?.counterId || "default"), scope: req.body?.scope, keys: req.body?.keys, expectedRevision: req.body?.expectedRevision, clientMutationId: req.body?.clientMutationId });
        res.json({ ok: true, revision: score.revision, updatedAt: score.updatedAt });
      } catch (error) { next(error); }
    });
    app.post("/api/counters/mutate", requireUser, async (req, res, next) => {
      try {
        if (req.body?.owner && String(req.body.owner).toLowerCase() !== req.user.username.toLowerCase()) return res.status(409).json({ error: "account changed; retry from the correct account" });
        const game = canonicalGame(req.headers["x-game"] || req.query.game || req.body?.game) || "zzz";
        const score = await counters.mutate({ userId: req.user._id, game, counterId: String(req.body?.counterId || "default"), key: req.body?.key, slug: req.body?.slug, entityType: req.body?.entityType, delta: req.body?.delta, clientMutationId: req.body?.clientMutationId });
        res.json({ ok: true, applied: true, revision: score.revision, updatedAt: score.updatedAt });
      } catch (error) { next(error); }
    });
  }
}
