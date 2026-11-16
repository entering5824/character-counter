import { PRIVATE_CAPABILITIES } from "../private-access.mjs";
import { serializeCharacter } from "../services/characters.service.mjs";

export function registerCatalogRoutes({ app, runtime, asyncRoute, requirePrivateCapability, gameFrom }) {
  const requireSettings = requirePrivateCapability(PRIVATE_CAPABILITIES.SETTINGS);
  const requireCatalog = requirePrivateCapability(PRIVATE_CAPABILITIES.CATALOG);

  app.get("/api/characters", asyncRoute(async (req, res) => res.json(await runtime.charactersService.catalog(req.query.game || req.headers["x-game"] || "zzz", req.query.poolType))));
  app.get("/api/settings/characters", requireSettings, asyncRoute(async (req, res) => res.json(await runtime.charactersService.list(req.query))));
  app.get("/api/settings/characters/check", requireSettings, asyncRoute(async (req, res) => res.json(await runtime.charactersService.availability(req.query))));
  app.post("/api/settings/characters", requireSettings, asyncRoute(async (req, res) => { const item = await runtime.charactersService.create(req.body || {}); runtime.charactersService.invalidate(item.game); res.status(201).json({ item }); }));
  app.patch("/api/settings/characters/reorder", requireSettings, asyncRoute(async (req, res) => { const result = await runtime.charactersService.reorder(req.body || {}); runtime.charactersService.invalidate(); res.json(result); }));
  app.post("/api/settings/characters/bulk/preview", requireSettings, asyncRoute(async (req, res) => res.json(await runtime.charactersService.bulkPreview(req.body || {}))));
  app.post("/api/settings/characters/bulk/apply", requireSettings, asyncRoute(async (req, res) => { const result = await runtime.charactersService.bulkApply(req.body || {}); runtime.charactersService.invalidate(); res.json(result); }));
  app.post("/api/settings/characters/import/preview", requireSettings, asyncRoute(async (req, res) => res.json(await runtime.charactersService.importPreview(req.body || {}))));
  app.post("/api/settings/characters/import/apply", requireSettings, asyncRoute(async (req, res) => { const result = await runtime.charactersService.importApply(req.body || {}); runtime.charactersService.invalidate(req.body?.game); res.json(result); }));
  app.patch("/api/settings/characters/:id/status", requireSettings, asyncRoute(async (req, res) => { const item = await runtime.charactersService.setStatus(req.params.id, req.body || {}); runtime.charactersService.invalidate(item.game); res.json({ item }); }));
  app.patch("/api/settings/characters/:id", requireSettings, asyncRoute(async (req, res) => { const item = await runtime.charactersService.update(req.params.id, req.body || {}); runtime.charactersService.invalidate(item.game); res.json({ item }); }));
  app.delete("/api/settings/characters/:id", requireSettings, asyncRoute(async (req, res) => { const result = await runtime.charactersService.remove(req.params.id); runtime.charactersService.invalidate(); res.json(result); }));

  app.get("/api/admin/equipment-links", requireCatalog, asyncRoute(async (req, res) => res.json(await runtime.charactersService.equipmentMapping(gameFrom(req)))));
  app.patch("/api/admin/equipment-links", requireCatalog, asyncRoute(async (req, res) => { const game = gameFrom(req); const result = await runtime.charactersService.patchEquipmentMapping(game, req.body || {}); runtime.charactersService.invalidate(game); res.json(result); }));
  app.get("/api/admin/roster", requireCatalog, asyncRoute(async (req, res) => {
    const game = gameFrom(req);
    const [pool, docs] = await Promise.all([runtime.rollPoolsService.get(game), runtime.charactersRepository.findAllByGame(game)]);
    res.json({ ...pool, characters: docs.map(serializeCharacter) });
  }));
  app.get("/api/admin/assets", requireCatalog, asyncRoute(async (req, res) => {
    const inventory = await runtime.assetsService.inventory(gameFrom(req));
    res.json({ ...inventory, assets: inventory.assets.map((asset) => ({ ...asset, ready: asset.ready ?? asset.status === "ready" })) });
  }));
  app.put("/api/admin/assets/replace", requireCatalog, asyncRoute(async (req, res) => res.json(await runtime.assetsService.replace(gameFrom(req), req.body || {}))));
  app.delete("/api/admin/assets", requireCatalog, asyncRoute(async (req, res) => res.json(await runtime.assetsService.remove(gameFrom(req), req.body?.storagePath))));
  app.get("/api/admin/roster-assets", requireCatalog, asyncRoute(async (req, res) => {
    const game = gameFrom(req);
    const [pool, docs] = await Promise.all([runtime.rollPoolsService.get(game), runtime.charactersRepository.findAllByGame(game)]);
    let inventory;
    try { inventory = await runtime.assetsService.inventory(game); }
    catch (error) { inventory = { assets: [], sync: { status: "failed", message: error.message, history: [] } }; }
    const characters = docs.map((doc) => {
      const item = serializeCharacter(doc);
      const characterAsset = inventory.assets.find((asset) => asset.kind === "character" && asset.storagePath === doc.imagePath);
      const weaponAsset = inventory.assets.find((asset) => asset.kind === "weapon" && asset.storagePath === doc.signatureWeapon?.imagePath);
      return { ...item, rosterVisible: doc.rosterSelected === true, characterAsset, equipment: item.equipment ? { ...item.equipment, asset: weaponAsset } : null, issues: { character: !item.image, weapon: Boolean(item.equipment && !item.equipment.image), pending: !item.image || Boolean(item.equipment && !item.equipment.image) } };
    });
    res.json({ game, rosterOrder: pool.selected, characters, total: characters.length, ...inventory });
  }));
  app.post("/api/admin/roster-assets/sync", requireCatalog, asyncRoute(async (req, res) => res.json(await runtime.assetsService.scan(gameFrom(req)))));
  app.post("/api/admin/roster-assets/upload", requireCatalog, asyncRoute(async (req, res) => res.status(201).json(await runtime.assetsService.upload(gameFrom(req), req.body || {}))));
  app.post("/api/admin/roster-assets/replace", requireCatalog, asyncRoute(async (req, res) => res.json(await runtime.assetsService.replace(gameFrom(req), req.body || {}))));
  app.post("/api/admin/roster-assets/delete", requireCatalog, asyncRoute(async (req, res) => res.json(await runtime.assetsService.remove(gameFrom(req), req.body?.storagePath))));
  app.patch("/api/admin/roster-assets/:id", requireCatalog, asyncRoute(async (req, res) => res.json({ item: await runtime.assetsService.assign(req.params.id, gameFrom(req), req.body || {}) })));
  app.patch("/api/admin/roster-assets/selection/:game", requireCatalog, asyncRoute(async (req, res) => {
    const pool = await runtime.rollPoolsService.replaceSelection(req.params.game, req.body?.selected, req.user.username, req.body?.expectedRevision);
    res.json(pool);
  }));
}
