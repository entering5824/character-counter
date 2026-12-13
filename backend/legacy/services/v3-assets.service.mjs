import { assetPrefix, assetPublicUrl } from "../assets.config.mjs";
import { listStorageObjects } from "./storage-list.mjs";
import { createSlug, normalizeGame } from "../utils/slug.mjs";
export function createV3AssetsService({ config, charactersService = undefined, charactersRepository = undefined, listObjects = listStorageObjects }) {
  const cache = new Map();
  function gameOf(value) {
    const game = normalizeGame(value);
    if (!game) throw Object.assign(new Error("invalid game"), { status: 400 });
    return game;
  }
  async function scan(value) {
    const game = gameOf(value);
    const groups = await Promise.all(["character", "weapon"].map(async (kind) => {
      const files = await listObjects(config, assetPrefix(game, kind));
      return files.map((file) => {
        const name = file.name.replace(/\.[^.]+$/, "").replace(/-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, "").replace(/[-_]+/g, " ");
        const ready = Number(file.metadata?.size) !== 0;
        return { id: file.storagePath, game, kind, storagePath: file.storagePath, displayName: name, url: ready ? assetPublicUrl(config, file.storagePath, file.updated_at || '') : null, status: ready ? "ready" : "failed", syncState: ready ? "ready" : "failed" };
      });
    }));
    const result = { assets: groups.flat(), sync: { status: "completed", provider: "Supabase Storage", completedAt: new Date().toISOString(), history: [] } };
    cache.set(game, result);
    return result;
  }
  async function inventory(game) { return cache.get(gameOf(game)) || scan(game); }
  async function assign(id, value, payload) {
    const game = gameOf(value);
    const current = await charactersRepository.findById(id);
    if (!current || current.game !== game) throw Object.assign(new Error("character not found"), { status: 404 });
    const needsInventory = [payload?.characterAssetPath, payload?.weaponAssetPath].some((path) => path !== undefined && path !== null);
    const { assets } = needsInventory ? await inventory(game) : { assets: [] };
    const patch = { expectedRevision: payload?.expectedRevision };
    for (const [field, kind] of [["characterAssetPath", "character"], ["weaponAssetPath", "weapon"]]) {
      if (payload?.[field] === undefined) continue;
      if (payload[field] === null) {
        if (kind === "character") patch.imagePath = null;
        else if (current.signatureWeapon?.slug) patch.signatureWeapon = { ...current.signatureWeapon, imagePath: null };
        else throw Object.assign(new Error("Không có weapon để bỏ ảnh."), { status: 400 });
        continue;
      }
      const asset = assets.find((item) => item.storagePath === payload[field] && item.kind === kind && item.status === "ready");
      if (!asset) throw Object.assign(new Error("invalid asset"), { status: 400 });
      if (kind === "character") patch.imagePath = asset.storagePath;
      else {
        if (payload.preserveWeapon === true && current.signatureWeapon?.slug) patch.signatureWeapon = { ...current.signatureWeapon, imagePath: asset.storagePath };
        else {
          const slug = createSlug(asset.displayName);
          if (!slug) throw Object.assign(new Error("invalid weapon name"), { status: 400 });
          patch.signatureWeapon = { slug, name: asset.displayName, imagePath: asset.storagePath };
        }
      }
    }
    if (Object.keys(patch).length === 1) throw Object.assign(new Error("no asset changes provided"), { status: 400 });
    const item = await charactersService.update(id, patch);
    charactersService.invalidate(game);
    return item;
  }
  async function readOnly() { throw Object.assign(new Error("Legacy Storage is read-only"), { status: 403 }); }
  return { scan, inventory, assign, upload: readOnly, replace: readOnly, remove: readOnly };
}
