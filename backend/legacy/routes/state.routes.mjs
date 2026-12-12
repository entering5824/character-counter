import { hasPrivateCapability, PRIVATE_CAPABILITIES } from "../private-access.mjs";
import { ObjectId } from "mongodb";
import { serializeScore } from "../services/scores.service.mjs";

function requireStateAccess(req, _res, next) {
  const isObsRequest = req.headers["x-view"] === "obs";
  const owner = String(req.headers["x-owner"] || req.query.owner || "").trim();
  if (req.user || (isObsRequest && owner)) return next();
  return next(Object.assign(new Error("authentication required"), { status: 401 }));
}

export function registerStateRoutes({ app, runtime, asyncRoute, requireUser, gameFrom, fail }) {
  app.get("/api/state", requireStateAccess, asyncRoute(async (req, res) => {
    const game = gameFrom(req);
    const counterId = String(req.query.counterId || "default");
    const requestedOwner = String(req.headers["x-owner"] || req.query.owner || "").trim();
    const owner = req.user
      ? { _id: ObjectId.isValid(req.user.id) ? new ObjectId(req.user.id) : req.user.id, username: req.user.username }
      : await runtime.usersRepository.findByUsername(requestedOwner, { password: 0 });
    if (!owner || owner.active === false) return fail(404, "profile not found");
    const [score, rollPool, mapping] = await Promise.all([
      runtime.scoresService.get(owner._id, game, counterId),
      runtime.rollPoolsService.get(game),
      runtime.charactersService.equipmentMapping(game),
    ]);
    const main = serializeScore(score, rollPool.selected);
    res.json({
      authenticated: Boolean(req.user),
      owner: owner.username,
      poolOwner: rollPool.updatedBy,
      main: { ...main, sharedPool: true, poolRevision: rollPool.revision, poolUpdatedAt: rollPool.updatedAt, characterEquipment: mapping.mapping, characterWEngines: mapping.mapping, equipmentRevision: mapping.revision, equipmentUpdatedAt: mapping.updatedAt },
      count: { win: main.scores.win, lose: main.scores.lose, x2: main.scores.noDoi, x3: main.scores.noBa, text: "" },
    });
  }));

  app.patch("/api/main", requireUser, asyncRoute(async (req, res) => {
    const userId = ObjectId.isValid(req.user.id) ? new ObjectId(req.user.id) : req.user.id;
    const game = gameFrom(req);
    const counterId = String(req.body?.counterId || "default");
    let rollPool = null;
    if (Array.isArray(req.body?.selected)) {
      if (!hasPrivateCapability(req.user, PRIVATE_CAPABILITIES.SETTINGS)) fail(403, "permission denied");
      rollPool = await runtime.rollPoolsService.replaceSelection(game, req.body.selected, req.user.username);
    }
    const score = req.body?.scores && typeof req.body.scores === "object"
      ? await runtime.scoresService.patchMain({ userId, game, counterId, scores: req.body.scores })
      : await runtime.scoresService.getOrCreate(userId, game, counterId);
    res.json({ ok: true, revision: score.revision, updatedAt: score.updatedAt, poolRevision: rollPool?.revision ?? null, poolUpdatedAt: rollPool?.updatedAt ?? null });
  }));

  app.post("/api/counters/mutate", requireUser, asyncRoute(async (req, res) => {
    if (req.body?.owner && String(req.body.owner).toLowerCase() !== req.user.username.toLowerCase()) fail(409, 'account changed; retry from the correct account');
    const userId = ObjectId.isValid(req.user.id) ? new ObjectId(req.user.id) : req.user.id;
    const service = runtime.counters;
    const score = await service.mutate({ userId, game: gameFrom(req), counterId: String(req.body?.counterId || "default"), key: req.body?.key, slug: req.body?.slug, entityType: req.body?.entityType, delta: req.body?.delta, clientMutationId: req.body?.clientMutationId });
    res.json({ ok: true, applied: true, revision: score.revision, updatedAt: score.updatedAt });
  }));
  app.post("/api/counters/reset", requireUser, asyncRoute(async (req, res) => {
    if (req.body?.owner && String(req.body.owner).toLowerCase() !== req.user.username.toLowerCase()) return fail(409, "account changed; retry from the correct account");
    const userId = ObjectId.isValid(req.user.id) ? new ObjectId(req.user.id) : req.user.id;
    const score = await runtime.counters.reset({ userId, game: gameFrom(req), counterId: String(req.body?.counterId || "default"), scope: req.body?.scope, expectedRevision: req.body?.expectedRevision, clientMutationId: req.body?.clientMutationId });
    res.json({ ok: true, revision: score.revision, updatedAt: score.updatedAt });
  }));
}
