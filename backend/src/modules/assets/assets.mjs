import { listStorageTreeFiles } from "./storage-list.mjs";
import { canonicalGame, characterView } from "../read/read-model.mjs";
import { bucket as targetBucket, stagingBucket, objectPath } from "./target.mjs";

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
function gameId(value) { const game = canonicalGame(value); if (!game) fail(400, "invalid game"); return game; }
function imageBytes(payload) {
  const extensions = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
  const extension = extensions[payload?.type];
  const encoded = payload?.data;
  if (!extension || typeof encoded !== "string" || encoded.length > 1398104 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) fail(400, "invalid image or image exceeds 1 MB");
  const bytes = Buffer.from(encoded, "base64");
  if (!bytes.length || bytes.length > 1048576) fail(400, "invalid image or image exceeds 1 MB");
  const signature = extension === "png" ? bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) : extension === "jpg" ? bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) : extension === "gif" ? /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString("ascii")) : extension === "webp" ? bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP" : ["ftypavif", "ftypavis"].includes(bytes.subarray(4, 12).toString("ascii"));
  if (!signature) fail(400, "image content does not match its type");
  return { bytes, extension };
}

/** @param {{url?: string, bucket?: string, key?: string, assetBaseUrl?: string, fetcher?: typeof fetch, writable?: boolean, manifestReferences?: ((path: string) => Promise<unknown[]>) & {index?: (paths: string[]) => Promise<object>} }} options */
export function createStorageInventory({ url, bucket, key, assetBaseUrl, fetcher = fetch, writable = false, manifestReferences = async () => [] }) {
  const target = bucket === targetBucket || bucket === stagingBucket;
  function checkWrite() {
    if (!target || !writable) fail(403, "Storage is read-only");
  }
  async function list(prefix) {
    if (!url || !bucket || !key) fail(503, "Storage is not configured");
    const entries = [];
    for (let offset = 0; ; offset += 1000) {
      const response = await fetcher(`${url.replace(/\/+$/, "")}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
        method: "POST", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": "application/json" },
        body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }), redirect: "error", signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) fail(502, `Storage listing failed (HTTP ${response.status})`);
      let page;
      try { page = await response.json(); } catch { fail(502, "Invalid Storage listing"); }
      if (!Array.isArray(page)) fail(502, "Invalid Storage listing");
      for (const item of page) {
        if (!item?.id || typeof item.name !== "string" || item.name.includes("/") || item.name.includes("\\") || item.name === "." || item.name === ".." || !/\.(avif|gif|jpe?g|png|webp)$/i.test(item.name)) continue;
        entries.push({ storagePath: `${prefix}/${item.name}`, size: Number(item.metadata?.size || 0), ready: Number(item.metadata?.size) > 0 });
      }
      if (page.length < 1000) return entries;
      if (offset >= 99000) fail(502, "Storage listing exceeds limit");
    }
  }
  return {
    async upload(value, payload) {
      checkWrite();
      const game = gameId(value);
      if (!url || !bucket || !key) fail(503, "Storage is not configured");
      if (!["character", "weapon"].includes(payload?.kind)) fail(400, "invalid asset kind");
      const { bytes, extension } = imageBytes(payload);
      const name = String(payload.name || "image").replace(/\.[^.]+$/, "").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70) || "image";
      const storagePath = objectPath(game, payload.kind, name, extension);
      const response = await fetcher(`${url.replace(/\/+$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}/${storagePath.split("/").map(encodeURIComponent).join("/")}`, {
        method: "POST", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": payload.type, "x-upsert": "false" }, body: bytes, redirect: "error", signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) fail(502, `Storage upload failed (HTTP ${response.status})`);
      return { storagePath };
    },
    async replace(value, payload) {
      checkWrite();
      const game = gameId(value);
      if (typeof payload?.storagePath !== "string") fail(400, "storagePath is required");
      const asset = (await this.scan(game)).assets.find((item) => item.storagePath === payload.storagePath);
      if (!asset) fail(404, "asset not found");
      const { bytes, extension } = imageBytes(payload);
      const currentExtension = asset.storagePath.split(".").pop().toLowerCase().replace(/^jpeg$/, "jpg");
      if (currentExtension !== extension) fail(400, "replacement image must use the same format");
      const response = await fetcher(`${url.replace(/\/+$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}/${asset.storagePath.split("/").map(encodeURIComponent).join("/")}`, {
        method: "PUT", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": payload.type, "cache-control": "no-cache" }, body: bytes, redirect: "error", signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) fail(502, `Storage replacement failed (HTTP ${response.status})`);
      return { storagePath: asset.storagePath };
    },
    async remove(value, storagePath) {
      checkWrite();
      const game = gameId(value);
      if (typeof storagePath !== "string") fail(400, "storagePath is required");
      const asset = (await this.scan(game)).assets.find((item) => item.storagePath === storagePath);
      if (!asset) fail(404, "asset not found");
      if ((await manifestReferences(storagePath)).length) fail(409, "asset is referenced by a storage manifest");
      const response = await fetcher(`${url.replace(/\/+$/, "")}/storage/v1/object/${encodeURIComponent(bucket)}`, {
        method: "DELETE", headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: `Bearer ${key}` } : {}), "content-type": "application/json" }, body: JSON.stringify({ prefixes: [storagePath] }), redirect: "error", signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) fail(502, `Storage delete failed (HTTP ${response.status})`);
      return { deleted: storagePath };
    },
    async archiveObjects() {
      if (!target || !url || !key) fail(503, "Storage is not configured");
      const files = await listStorageTreeFiles({ supabaseUrl: url, supabaseBucket: bucket, supabaseServiceRoleKey: key }, "", fetcher);
      return files.map(item => ({ storagePath: item.storagePath, size: Number(item.metadata?.size) }));
    },
    async download(path) {
      if (!target || typeof path !== "string" || path.includes("\\") || path.split("/").some(p => !p || p === "." || p === "..")) fail(400, "Invalid object");
      const encoded = path.split("/").map(encodeURIComponent).join("/");
      const response = await fetcher(url + "/storage/v1/object/authenticated/" + bucket + "/" + encoded, {
        headers: { apikey: key, ...(!key.startsWith("sb_secret_") ? { Authorization: "Bearer " + key } : {}) },
        redirect: "error", signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) fail(502, "Download failed");
      return Buffer.from(await response.arrayBuffer());
    },
    async scan(value, { checkManifests = true } = {}) {
      const game = gameId(value);
      if (!url || !bucket || !key) fail(503, "Storage is not configured");
      if (!target) fail(403, "Unexpected Storage bucket");
      const base = (assetBaseUrl || `${url.replace(/\/+$/, "")}/storage/v1/object/public/${encodeURIComponent(bucket)}`).replace(/\/+$/, "");
      const folders = [["character", "characters"], ["weapon", "equipment"]];
      if (game === "gi") folders.push(["weapon", "weapons"]);
      const groups = await Promise.all(folders.map(async ([kind, path]) => {
        const prefix = game + "/" + path;
        return (await list(prefix)).map((item) => ({ ...item, kind, url: item.ready ? `${base}/${item.storagePath.split("/").map(encodeURIComponent).join("/")}` : null }));
      }));
      const assets = groups.flat();
      const index = checkManifests && manifestReferences.index ? await manifestReferences.index(assets.map((asset) => asset.storagePath)) : null;
      return { game, readOnly: !target || !writable, assets: assets.map((asset) => ({ ...asset, manifestReferences: index?.[asset.storagePath] || [], manifestChecked: Boolean(index) })) };
    },
  };
}

export function createAssetsService({ inventory, characters, assetBaseUrl = /** @type {import("../read/read-model.mjs").AssetSource} */ ("") }) {
  return {
    async scan(game) {
      const canonical = gameId(game);
      const charactersInGame = characters.listAssetsByGame ? await characters.listAssetsByGame(canonical) : [];
      let result;
      try { result = await inventory.scan(canonical); }
      catch (error) {
        if (error.status !== 503 || !assetBaseUrl) throw error;
        const referenced = new Map();
        for (const character of charactersInGame) for (const [kind, storagePath] of [["character", character.imagePath], ["weapon", character.signatureWeapon?.imagePath]]) {
          if (!storagePath) continue;
          const url = characterView({ _id: "", imagePath: storagePath }, typeof assetBaseUrl === "string" ? assetBaseUrl : assetBaseUrl.base).image;
          if (url) referenced.set(storagePath, { kind, storagePath, url, ready: true, manifestChecked: false, manifestReferences: [] });
        }
        result = { game: canonical, assets: [...referenced.values()], readOnly: true, inventoryMode: "references" };
      }
      const references = new Map();
      const addReference = (storagePath, kind, character) => {
        if (typeof storagePath !== "string" || !storagePath) return;
        const list = references.get(storagePath) || [];
        list.push({ kind, characterName: character.name, characterSlug: character.slug });
        references.set(storagePath, list);
      };
      for (const character of charactersInGame) {
        addReference(character.imagePath, "character", character);
        addReference(character.signatureWeapon?.imagePath, "weapon", character);
      }
      const byPath = new Map(result.assets.map((asset) => [asset.storagePath, asset]));
      const issues = [];
      const assets = result.assets.map((asset) => {
        const assignedTo = references.get(asset.storagePath) || [];
        if (!asset.ready) issues.push({ type: "empty-object", storagePath: asset.storagePath, kind: asset.kind });
        if (!assignedTo.length) issues.push({ type: "unassigned", storagePath: asset.storagePath, kind: asset.kind });
        if (assignedTo.some((reference) => reference.kind !== asset.kind)) issues.push({ type: "wrong-kind", storagePath: asset.storagePath, kind: asset.kind, references: assignedTo });
        const manifestReferences = asset.manifestReferences || [];
        const usage = assignedTo.length ? "used" : manifestReferences.length ? "source" : asset.manifestChecked ? "unused" : "unknown";
        return { ...asset, referenceCount: assignedTo.length, assignedTo, usage, protected: assignedTo.length > 0 || manifestReferences.length > 0, filename: asset.storagePath.split("/").pop() };

      });
      for (const [storagePath, assignedTo] of references) {
        const asset = byPath.get(storagePath);
        if (!asset) issues.push({ type: "missing-reference", storagePath, kind: assignedTo[0]?.kind, references: assignedTo });
      }
      return { ...result, assets, issues, usageCounts: Object.fromEntries(["used", "source", "unused", "unknown"].map((usage) => [usage, assets.filter((asset) => asset.usage === usage).length])), issueCounts: Object.fromEntries(["empty-object", "unassigned", "wrong-kind", "missing-reference"].map((type) => [type, issues.filter((issue) => issue.type === type).length])) };
    },
    upload: (game, payload) => inventory.upload(game, payload),
    replace: (game, payload) => inventory.replace(game, payload),
    async remove(game, storagePath) {
      const found = (await inventory.scan(game)).assets.some((asset) => asset.storagePath === storagePath);
      if (!found) fail(404, "asset not found");
      const references = await characters.assetReferences(storagePath);
      if (references > 0) fail(409, "asset is assigned to a character");
      return inventory.remove(game, storagePath);
    },
    async assign(id, gameValue, payload) {
      const game = gameId(gameValue);
      if (!Number.isSafeInteger(payload?.expectedRevision) || payload.expectedRevision < 0) fail(400, "expectedRevision is required");
      const current = await characters.findById(id);
      if (!current || current.game !== game) fail(404, "character not found");
      if (Number(current.revision || 0) !== payload.expectedRevision) fail(409, "character changed in another session");
      const fields = [["characterAssetPath", "character"], ["weaponAssetPath", "weapon"]].filter(([field]) => payload[field] !== undefined);
      if (!fields.length) fail(400, "no asset changes provided");
      if (fields.some(([field]) => payload[field] !== null && typeof payload[field] !== "string")) fail(400, "invalid asset");
      const assets = fields.some(([field]) => payload[field] !== null) ? (await this.scan(game)).assets : [];
      const patch = { updatedAt: new Date() };
      for (const [field, kind] of fields) {
        const path = payload[field];
        if (path !== null && !assets.some((asset) => asset.storagePath === path && asset.kind === kind && asset.ready)) fail(400, "invalid asset");
        if (kind === "character") patch.imagePath = path;
        else {
          if (!current.signatureWeapon?.slug) fail(400, "character has no linked weapon");
          patch.signatureWeapon = { ...current.signatureWeapon, imagePath: path };
        }
      }
      const saved = await characters.update(id, current.revision, patch);
      if (!saved) fail(409, "character changed in another session");
      return characterView(saved, assetBaseUrl);
    },
  };
}
