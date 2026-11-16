import { assetPrefix, assetPublicUrl } from "../assets.config.mjs";
import { findManifestReferences, listStorageObjects } from "./storage-list.mjs";
import { createSlug, normalizeGame } from "../utils/slug.mjs";
import { randomUUID } from "node:crypto";

function readImage(payload) {
  const types = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
  const ext = types[payload?.type];
  const encoded = payload?.data;
  if (!ext || typeof encoded !== "string" || encoded.length > 1400000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Object.assign(new Error("invalid image or image exceeds 1 MB"), { status: 400 });
  const bytes = Buffer.from(encoded, "base64");
  if (!bytes.length || bytes.length > 1048576) throw Object.assign(new Error("image exceeds 1 MB"), { status: 400 });
  const valid = ext === "png" ? bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) : ext === "jpg" ? bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) : ext === "gif" ? /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString("ascii")) : ext === "webp" ? bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP" : bytes.subarray(4, 12).toString("ascii") === "ftypavif" || bytes.subarray(4, 12).toString("ascii") === "ftypavis";
  if (!valid) throw Object.assign(new Error("image content does not match its type"), { status: 400 });
  return { bytes, ext };
}

export function createV3AssetsService({ config, charactersService, charactersRepository, listObjects = listStorageObjects, findManifestRefs = findManifestReferences }) {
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
  async function upload(value, payload) {
    const game = gameOf(value);
    const kind = payload?.kind;
    if (!["character", "weapon"].includes(kind)) throw Object.assign(new Error("invalid asset kind"), { status: 400 });
    const { bytes, ext } = readImage(payload);
    const name = createSlug(String(payload.name || "image").replace(/\.[^.]+$/, "")).slice(0, 70) || "image";
    const storagePath = `${assetPrefix(game, kind)}/${name}-${randomUUID()}.${ext}`;
    const key = config.supabaseServiceRoleKey;
    if (!config.supabaseUrl || !key) throw Object.assign(new Error("Storage is not configured"), { status: 503 });
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(config.supabaseBucket)}/${storagePath.split('/').map(encodeURIComponent).join('/')}`, { method: "POST", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": payload.type, "x-upsert": "false" }, body: bytes, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Object.assign(new Error(`Storage upload failed (HTTP ${response.status})`), { status: 502 });
    cache.delete(game);
    return { storagePath };
  }
  async function replace(value, payload) {
    const game = gameOf(value);
    const { bytes, ext } = readImage(payload);
    const { assets } = await scan(game);
    const asset = assets.find((item) => item.storagePath === payload?.storagePath);
    if (!asset) throw Object.assign(new Error("Không tìm thấy ảnh trong thư viện của game này."), { status: 404 });
    const oldExt = asset.storagePath.split('.').pop().toLowerCase().replace(/^jpeg$/, 'jpg');
    if (oldExt !== ext) throw Object.assign(new Error("Ảnh thay thế phải cùng định dạng với ảnh hiện tại."), { status: 400 });
    const key = config.supabaseServiceRoleKey;
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(config.supabaseBucket)}/${asset.storagePath.split('/').map(encodeURIComponent).join('/')}`, { method: "PUT", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": payload.type, "cache-control": "no-cache" }, body: bytes, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Object.assign(new Error(`Storage update failed (HTTP ${response.status})`), { status: 502 });
    cache.delete(game);
    return { storagePath: asset.storagePath };
  }
  async function remove(value, path) {
    const game = gameOf(value);
    const { assets } = await scan(game);
    const asset = assets.find((item) => item.storagePath === path);
    if (!asset) throw Object.assign(new Error("Không tìm thấy ảnh trong thư viện của game này."), { status: 404 });
    const groups = await Promise.all(["gi", "hsr", "ww", "zzz"].map((id) => charactersRepository.findAllByGame(id)));
    if (groups.flat().some((doc) => doc.imagePath === path || doc.signatureWeapon?.imagePath === path)) throw Object.assign(new Error("Ảnh đang được nhân vật hoặc weapon sử dụng. Hãy đổi ảnh được gán trước khi xóa."), { status: 409 });
    if ((await findManifestRefs(config, path)).length) throw Object.assign(new Error("Ảnh đang được manifest trong Storage sử dụng; chưa thể xóa."), { status: 409 });
    const key = config.supabaseServiceRoleKey;
    const response = await fetch(`${config.supabaseUrl}/storage/v1/object/${encodeURIComponent(config.supabaseBucket)}`, { method: "DELETE", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": "application/json" }, body: JSON.stringify({ prefixes: [path] }), signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Object.assign(new Error(`Storage delete failed (HTTP ${response.status})`), { status: 502 });
    cache.delete(game);
    return { deleted: path };
  }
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
  return { scan, inventory, assign, upload, replace, remove };
}
