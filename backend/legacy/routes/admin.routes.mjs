import { randomUUID } from "node:crypto";
import { ALLOWED_COLLECTIONS } from "../config.mjs";
import { PRIVATE_CAPABILITIES } from "../private-access.mjs";
import { hashPasswordString } from "../../src/modules/auth/passwords.mjs";

export function registerAdminRoutes({ app, runtime, asyncRoute, requirePrivateCapability, serializeUser, fail, queryDate, scoreTotalExpression }) {
  const requireControl = requirePrivateCapability(PRIVATE_CAPABILITIES.CONTROL);
  const requireAnalytics = requirePrivateCapability(PRIVATE_CAPABILITIES.ANALYTICS);
  const requireOperations = requirePrivateCapability(PRIVATE_CAPABILITIES.OPERATIONS);

  app.post("/api/admin/users", requireControl, asyncRoute(async (req, res) => {
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const password = req.body?.password;
    const role = req.body?.role ?? "user";
    if (!/^[a-zA-Z0-9_.-]{3,80}$/.test(username) || typeof password !== "string" || password.length < 8 || password.length > 500 || !["admin", "user"].includes(role)) fail(400, "invalid account data");
    const now = new Date();
    const user = { username, password: await hashPasswordString(password), role, active: true, sessionVersion: 0, sessionEpoch: randomUUID(), createdAt: now, updatedAt: now };
    const result = await runtime.usersRepository.insertUser(user);
    res.status(201).json({ user: serializeUser({ ...user, _id: result.insertedId }) });
  }));
  app.get("/api/admin/users", requireControl, asyncRoute(async (_req, res) => res.json({ users: (await runtime.usersRepository.listSafe()).map(serializeUser) })));
  app.get("/api/admin/moderation/owners", requireControl, asyncRoute(async (_req, res) => res.json({ owners: (await runtime.usersRepository.listSafe()).map((user) => ({ ...serializeUser(user), status: user.active === false ? "suspended" : "active", moderationNote: "" })) })));
  app.patch("/api/admin/moderation/owners/:username", requireControl, asyncRoute(async (req, res) => {
    if (req.params.username === req.user.username && (req.body?.role === "user" || req.body?.status === "suspended" || req.body?.active === false)) fail(400, "you cannot demote or suspend your own account");
    const patch = {};
    if (["admin", "user"].includes(req.body?.role)) patch.role = req.body.role;
    if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);
    if (req.body?.status) patch.active = req.body.status !== "suspended";
    const updated = await runtime.usersRepository.updateByUsername(req.params.username, patch);
    if (!updated) fail(404, "user not found");
    res.json({ user: serializeUser(updated) });
  }));
  app.post("/api/admin/users/:username/password", requireControl, asyncRoute(async (req, res) => {
    if (req.params.username === req.user.username) fail(400, "cannot reset the current account from this screen");
    if (typeof req.body?.password !== "string" || req.body.password.length < 8 || req.body.password.length > 500) fail(400, "invalid password reset");
    const user = await runtime.usersRepository.resetPassword(req.params.username, await hashPasswordString(req.body.password));
    if (!user) fail(404, "user not found");
    res.json({ user: serializeUser(user) });
  }));

  app.get("/api/admin/analytics/summary", requireAnalytics, asyncRoute(async (req, res) => {
    const match = {};
    if (req.query.game) match.game = req.query.game;
    if (req.query.startDate || req.query.endDate) {
      match.updatedAt = {};
      if (req.query.startDate) match.updatedAt.$gte = queryDate(req.query.startDate);
      if (req.query.endDate) match.updatedAt.$lte = queryDate(req.query.endDate, true);
    }
    if (req.query.owner) {
      const owner = await runtime.usersRepository.findByUsername(req.query.owner, { _id: 1 });
      match.userId = owner?._id || null;
    }
    const [result] = await runtime.scoresService.aggregate([
      { $match: match },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "owner" } },
      { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
      { $project: { owner: { $ifNull: ["$owner.username", "unknown"] }, game: 1, updatedAt: 1, total: scoreTotalExpression } },
      { $facet: { total: [{ $count: "count" }], games: [{ $group: { _id: "$game", total: { $sum: "$total" } } }], owners: [{ $group: { _id: "$owner", total: { $sum: "$total" } } }, { $sort: { total: -1 } }], daily: [{ $group: { _id: { date: { $dateToString: { date: "$updatedAt", format: "%Y-%m-%d" } }, owner: "$owner" } } }, { $group: { _id: "$_id.date", count: { $sum: 1 } } }, { $sort: { _id: 1 } }] } },
    ]);
    const totals = { zzz: 0, gi: 0, hsr: 0, ww: 0 };
    for (const row of result?.games || []) totals[row._id] = Number(row.total || 0);
    res.json({ filters: { startDate: req.query.startDate || null, endDate: req.query.endDate || null, game: req.query.game || null, owner: req.query.owner || null }, scoreSnapshotCount: result?.total?.[0]?.count || 0, totalScoreByGame: totals, dailySnapshotOwners: (result?.daily || []).map((row) => ({ date: row._id, count: row.count })), highestScoreAccounts: (result?.owners || []).map((row) => ({ owner: row._id, scoreTotal: row.total })) });
  }));

  app.get("/api/admin/ops/health", requireOperations, asyncRoute(async (_req, res) => {
    const started = performance.now();
    const counts = Object.fromEntries(await Promise.all(ALLOWED_COLLECTIONS.map(async (name) => [name, await runtime.db.collection(name).countDocuments()])));
    res.json({ ok: true, db: runtime.db.databaseName, connected: true, collections: counts, latencyMs: Math.round(performance.now() - started) });
  }));
  app.get("/api/admin/ops/backup", requireOperations, asyncRoute(async (req, res) => {
    if (runtime.backupService) return res.json(await runtime.backupService.exportRecords());
    const query = req.query.game ? { game: req.query.game } : {};
    const [users, characters, scores] = await Promise.all([runtime.usersRepository.listSafe(), runtime.charactersRepository.collection.find(query).toArray(), runtime.scoresRepository.list(query)]);
    res.json({ schemaVersion: 3, database: runtime.db.databaseName, exportedAt: new Date().toISOString(), collections: { users, characters, scores } });
  }));
  if (runtime.backupService) {
    app.post("/api/admin/ops/backup/preview-restore", requireOperations, asyncRoute(async (req, res) => res.json(await runtime.backupService.previewRestore(req.body?.backup))));
    app.post("/api/admin/ops/backup/restore", requireOperations, asyncRoute(async (req, res) => res.json(await runtime.backupService.restoreRecords(req.body?.backup, req.body?.confirmation))));
  }
}
