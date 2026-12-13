import { createHmac, timingSafeEqual } from "node:crypto";
import { canonicalGameId as canonicalGame } from "../../../shared/games/ids.js";

export function registerRosterRoutes(app, { roster, assets, sessionSecret, requireUser, requireSettings, requireCapability }) {
  if (roster) {
    app.get("/api/settings/roster", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await roster.get(req.query.game || req.headers["x-game"] || "zzz")); } catch (error) { next(error); }
    });
    app.patch("/api/settings/roster/:game", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await roster.saveSettings(req.params.game, req.body || {}, req.user.username)); } catch (error) { next(error); }
    });
    const requireCatalog = requireCapability("catalog");
    app.get("/api/admin/roster", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await roster.get(req.query.game || req.headers["x-game"] || "zzz")); } catch (error) { next(error); }
    });
    app.patch("/api/admin/roster-assets/selection/:game", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await roster.replace(req.params.game, req.body?.selected, req.user.username, req.body?.expectedRevision)); } catch (error) { next(error); }
    });
  }
  if (assets) {
    const cleanupSignature = (username, game, path) => createHmac("sha256", sessionSecret).update(JSON.stringify(["settings-upload-cleanup", username, game, path])).digest("base64url");
    app.get("/api/settings/assets", requireUser, requireSettings, async (req, res, next) => {
      try { res.json(await assets.scan(req.query.game || "gi")); } catch (error) { next(error); }
    });
    app.post("/api/settings/assets/upload", requireUser, requireSettings, async (req, res, next) => {
      try {
        if (req.body?.kind !== "weapon") return res.status(400).json({ error: "weapon images only" });
        const game = canonicalGame(req.query.game || "gi");
        const uploaded = await assets.upload(game, req.body);
        res.status(201).json({ ...uploaded, cleanupToken: cleanupSignature(req.user.username, game, uploaded.storagePath) });
      } catch (error) { next(error); }
    });
    app.delete("/api/settings/assets", requireUser, requireSettings, async (req, res, next) => {
      try {
        const game = canonicalGame(req.query.game || "gi");
        const storagePath = req.body?.storagePath;
        const supplied = Buffer.from(String(req.body?.cleanupToken || ""));
        const expected = Buffer.from(cleanupSignature(req.user.username, game, storagePath));
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return res.status(403).json({ error: "cleanup requires a receipt for a new Settings upload" });
        res.json(await assets.remove(game, storagePath));
      } catch (error) { next(error); }
    });
    const requireCatalog = requireCapability("catalog");
    app.get("/api/admin/assets", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await assets.scan(req.query.game || req.headers["x-game"] || "zzz")); } catch (error) { next(error); }
    });
    app.post("/api/admin/roster-assets/upload", requireUser, requireCatalog, async (req, res, next) => {
      try { res.status(201).json(await assets.upload(req.headers["x-game"] || req.query.game || "zzz", req.body || {})); } catch (error) { next(error); }
    });
    app.put("/api/admin/assets/replace", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await assets.replace(req.headers["x-game"] || req.query.game || "zzz", req.body || {})); } catch (error) { next(error); }
    });
    app.delete("/api/admin/assets", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json(await assets.remove(req.headers["x-game"] || req.query.game || "zzz", req.body?.storagePath)); } catch (error) { next(error); }
    });
    app.patch("/api/admin/roster-assets/:id", requireUser, requireCatalog, async (req, res, next) => {
      try { res.json({ item: await assets.assign(req.params.id, req.headers["x-game"] || req.query.game || "zzz", req.body || {}) }); } catch (error) { next(error); }
    });
  }
}
