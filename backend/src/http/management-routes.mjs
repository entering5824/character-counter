export function registerManagementRoutes(app, { management, accounts, backup, operations, publicService, requireUser, requireCapability }) {
  if (management) {
    app.get("/api/admin/analytics/summary", requireUser, requireCapability("analytics"), async (req, res, next) => {
      try { res.json(await management.summary(req.query)); } catch (error) { next(error); }
    });
    app.get("/api/admin/ops/health", requireUser, requireCapability("operations"), async (_req, res, next) => {
      try { res.json(await management.health()); } catch (error) { next(error); }
    });
  }
  if (accounts) {
    const requireControl = requireCapability("control");
    app.get("/api/admin/users", requireUser, requireControl, async (_req, res, next) => {
      try { res.json(await accounts.list()); } catch (error) { next(error); }
    });
    app.post("/api/admin/users", requireUser, requireControl, async (req, res, next) => {
      try { res.status(201).json(await accounts.create(req.body)); } catch (error) { next(error); }
    });
    app.get("/api/admin/users/inactive", requireUser, requireControl, async (req, res, next) => {
      try { res.json(await accounts.previewInactive(req.user.username)); } catch (error) { next(error); }
    });
    app.delete("/api/admin/users/inactive", requireUser, requireControl, async (req, res, next) => {
      try { res.json(await accounts.deleteInactive(req.user.username, req.body)); } catch (error) { next(error); }
    });
    app.get("/api/admin/moderation/owners", requireUser, requireControl, async (_req, res, next) => {
      try { const result = await accounts.list(); res.json({ owners: result.users.map((user) => ({ ...user, status: user.active ? "active" : "suspended", moderationNote: "" })) }); } catch (error) { next(error); }
    });
    app.patch("/api/admin/moderation/owners/:username", requireUser, requireControl, async (req, res, next) => {
      try { res.json(await accounts.update(req.user.username, req.params.username, req.body)); } catch (error) { next(error); }
    });
    app.post("/api/admin/users/:username/password", requireUser, requireControl, async (req, res, next) => {
      try { res.json(await accounts.resetPassword(req.user.username, req.params.username, req.body)); } catch (error) { next(error); }
    });
  }
  if (backup) {
    const requireOperations = requireCapability("operations");
    if (operations) {
      app.get("/api/admin/ops/records", requireUser, requireOperations, async (_req, res) => res.json(await operations.report()));
      app.get("/api/admin/ops/archive", requireUser, requireOperations, async (req, res) => {
        if (!["storage","combined"].includes(req.query.scope)) return res.sendStatus(400);
        await operations.archive(res, req.query.scope === "combined" ? await backup.exportRecords() : null);
      });
    }
    app.get("/api/admin/ops/backup", requireUser, requireOperations, async (_req, res, next) => {
      try { res.json(await backup.exportRecords()); } catch (error) { next(error); }
    });
    app.post("/api/admin/ops/backup/preview-restore", requireUser, requireOperations, async (req, res, next) => {
      try { res.json(await backup.previewRestore(req.body?.backup)); } catch (error) { next(error); }
    });
    app.post("/api/admin/ops/backup/restore", requireUser, requireOperations, async (req, res, next) => {
      try { res.json(await backup.restoreRecords(req.body?.backup, req.body?.confirmation)); } catch (error) { next(error); }
    });
  }
  if (publicService) {
    app.get("/api/public/stats", async (_req, res, next) => {
      try { res.json(await publicService.stats()); } catch (error) { next(error); }
    });
    app.get("/api/public/profiles/:owner/:game", async (req, res, next) => {
      try { res.json(await publicService.profile(req.params.owner, req.params.game)); } catch (error) { next(error); }
    });
  }
}
