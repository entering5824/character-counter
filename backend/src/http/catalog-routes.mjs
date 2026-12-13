export function registerCatalogRoutes(app, { adminCatalog, catalogImport, catalogBulk, requireUser, requireSettings, requireCapability }) {
  if (adminCatalog) {
    app.get("/api/settings/characters", requireUser, requireSettings, async (req, res, next) => {
      try {
        res.json(await adminCatalog.list(req.query));
      } catch (error) { next(error); }
    });
    app.post("/api/settings/characters", requireUser, requireSettings, async (req, res, next) => {
      try { res.status(201).json({ item: await adminCatalog.create(req.body || {}) }); } catch (error) { next(error); }
    });
    app.patch("/api/settings/characters/:id", requireUser, requireSettings, async (req, res, next) => {
      try { res.json({ item: await adminCatalog.update(req.params.id, req.body || {}) }); } catch (error) { next(error); }
    });
  }
  if (catalogImport) {
    app.post("/api/settings/characters/import/preview", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogImport.preview(req.body)); } catch (error) { next(error); }
    });
    app.post("/api/settings/characters/import/apply", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogImport.apply(req.body)); } catch (error) { next(error); }
    });
  }
  if (catalogBulk) {
    app.post("/api/settings/characters/bulk/preview", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogBulk.preview(req.body)); } catch (error) { next(error); }
    });
    app.post("/api/settings/characters/bulk/apply", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await catalogBulk.apply(req.body)); } catch (error) { next(error); }
    });
    const requireCatalog = requireCapability("catalog");
    app.post("/api/admin/equipment-links/bulk/preview", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await catalogBulk.preview(req.body)); } catch (error) { next(error); }
    });
    app.post("/api/admin/equipment-links/bulk/apply", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await catalogBulk.apply(req.body)); } catch (error) { next(error); }
    });
  }
}
