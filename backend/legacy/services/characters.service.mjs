import crypto from "node:crypto";
import { assetPublicUrl } from "../assets.config.mjs";
import { getConfig } from "../config.mjs";
import { ObjectId } from "mongodb";
import { characterCreateSchema, characterPatchSchema } from "../validation/catalog.schemas.mjs";
import { createSlug, normalizeGame } from "../utils/slug.mjs";

function fail(status, message, details) { const error = new Error(message); error.status = status; if (details !== undefined) error.details = details; throw error; }
function escapeRegex(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function encodeCursor(offset) { return Buffer.from(JSON.stringify({ offset }), "utf8").toString("base64url"); }
function decodeCursor(value) { if (!value) return 0; try { const parsed = JSON.parse(Buffer.from(String(value), "base64url").toString("utf8")); return Number.isInteger(parsed?.offset) && parsed.offset >= 0 ? parsed.offset : null; } catch { return null; } }
function hash(value) { return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex"); }

export function serializeCharacter(doc) {
  if (!doc) return null;
  const image = assetPublicUrl(getConfig(), doc.imagePath);
  const weapon = doc.signatureWeapon;
  const weaponImage = assetPublicUrl(getConfig(), weapon?.imagePath);
  const equipment = weapon ? { ...weapon, relation: "signature", image: weaponImage, equipmentImageUrl: weaponImage, id: weapon.slug } : null;
  return { id: String(doc._id), game: doc.game, slug: doc.slug, name: doc.name, element: doc.element ?? null, aliases: Array.isArray(doc.aliases) ? doc.aliases : [], rarity: doc.rarity ?? null, pool: doc.pool ?? "unknown", poolType: doc.pool === "standard" ? "standard" : "limited", order: Number(doc.order || 0), sortOrder: Number(doc.order || 0), imagePath: doc.imagePath ?? null, image, characterImageUrl: image, signatureWeapon: weapon ?? null, equipment, equipmentId: weapon?.slug || "", rosterSelected: doc.rosterSelected === true, rosterOrder: doc.rosterOrder ?? null, rosterUpdatedAt: doc.rosterUpdatedAt || null, rosterUpdatedBy: doc.rosterUpdatedBy || null, active: doc.active !== false, isActive: doc.active !== false, revision: Number(doc.revision || 0), createdAt: doc.createdAt || null, updatedAt: doc.updatedAt || null };
}

function importInput(row, game) {
  const equipmentSlug = row?.equipment?.slug || row?.["equipment.slug"] || row?.equipmentId || "";
  return { game: row?.game || game, name: row?.name, slug: row?.slug, aliases: Array.isArray(row?.aliases) ? row.aliases : [], rarity: row?.rarity === "" || row?.rarity == null ? null : row.rarity, pool: row?.pool || row?.poolType || "limited", order: row?.order ?? row?.sortOrder ?? 0, active: row?.active === "false" ? false : row?.active !== false, equipment: equipmentSlug ? { slug: equipmentSlug, name: row?.equipment?.name || row?.["equipment.name"] || String(equipmentSlug).replace(/-/g, " "), relation: row?.equipment?.relation || "signature" } : null };
}

const IMPORT_COMPARE_FIELDS = [
  ["name", "Tên nhân vật"],
  ["slug", "Mã nhân vật"],
  ["pool", "Nhóm"],
  ["rarity", "Độ hiếm"],
  ["order", "Thứ tự hiển thị"],
  ["active", "Trạng thái"],
  ["equipment", "Trang bị"],
];

function importDisplayValue(source, field) {
  if (!source) return "—";
  if (field === "equipment") return source.equipment?.slug || "Chưa gán";
  if (field === "active") return source.active === false ? "Đang ẩn" : "Đang hoạt động";
  return source[field] == null || source[field] === "" ? "—" : String(source[field]);
}

function getImportChanges(input, existing) {
  return IMPORT_COMPARE_FIELDS
    .map(([field, label]) => ({ field, label, from: importDisplayValue(existing, field), to: importDisplayValue(input, field) }))
    .filter((change) => change.from !== change.to);
}

export function createCharactersService(repository, options = {}) {
  async function equipmentPatch(current, input) {
    const patch = { ...input };
    if ("equipment" in patch && !("signatureWeapon" in patch)) {
      const equipment = patch.equipment;
      patch.signatureWeapon = equipment ? { slug: equipment.slug, name: equipment.name, imagePath: current?.signatureWeapon?.slug === equipment.slug ? current.signatureWeapon.imagePath ?? null : null } : null;
    }
    delete patch.equipment;
    if ("characterAssetPath" in patch) { patch.imagePath = patch.characterAssetPath; delete patch.characterAssetPath; }
    return patch;
  }
  const catalogCache = new Map();
  const mappingCache = new Map();
  function invalidate(game) {
    const normalized = normalizeGame(game);
    if (normalized) {
      for (const key of catalogCache.keys()) if (key.startsWith(`${normalized}:`)) catalogCache.delete(key);
      mappingCache.delete(normalized);
    } else {
      catalogCache.clear();
      mappingCache.clear();
    }
  }
  async function create(payload) {
    const input = characterCreateSchema.parse(payload);
    const duplicate = await repository.findBySlug(input.game, input.slug);
    if (duplicate) fail(409, "character slug already exists", { item: serializeCharacter(duplicate) });
    const now = new Date(); const doc = { ...await equipmentPatch(null, input), revision: 0, createdAt: now, updatedAt: now }; const result = await repository.insert(doc); return serializeCharacter({ ...doc, _id: result.insertedId });
  }
  async function update(id, payload) {
    const input = characterPatchSchema.parse(payload); const expectedRevision = input.expectedRevision; delete input.expectedRevision;
    const current = await repository.findById(id); if (!current) fail(404, "character not found");
    if (expectedRevision !== undefined && Number(current.revision || 0) !== expectedRevision) fail(409, "character changed in another session", { item: serializeCharacter(current) });
    if ((input.slug && input.slug !== current.slug) || (input.game && input.game !== current.game)) {
      const references = await deletionReferences(current);
      if (isReferenced(references)) fail(409, "cannot change character identity while referenced", { references });
    }
    if (input.game || input.slug) { const duplicate = await repository.findBySlug(input.game || current.game, input.slug || current.slug); if (duplicate && String(duplicate._id) !== String(current._id)) fail(409, "character slug already exists", { item: serializeCharacter(duplicate) }); }
    
    const updated = await repository.updateById(id, { ...await equipmentPatch(current, input), updatedAt: new Date() }, expectedRevision); if (!updated) { const latest = await repository.findById(id); fail(latest ? 409 : 404, latest ? "character changed in another session" : "character not found", latest ? { item: serializeCharacter(latest) } : undefined); } return serializeCharacter(updated);
  }
  async function list(query) {
    const game = normalizeGame(query.game); if (!game) fail(400, "invalid game"); const offset = decodeCursor(query.cursor); if (offset === null) fail(400, "invalid cursor"); const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit || "40", 10) || 40)); const filter = { game };
    if (["limited", "standard"].includes(query.poolType)) filter.pool = query.poolType; if (query.status === "active") filter.active = true; if (query.status === "hidden") filter.active = false;
    if (query.q) { const regex = new RegExp(escapeRegex(String(query.q).trim().slice(0, 120)), "i"); filter.$or = [{ name: regex }, { slug: regex }, { aliases: regex }, { "signatureWeapon.slug": regex }, { "signatureWeapon.name": regex }]; }
    const result = await repository.list(filter, offset, limit); const next = offset + result.items.length; return { items: result.items.map(serializeCharacter), total: result.total, limit, direction: query.direction === "prev" ? "prev" : "next", prevCursor: offset > 0 ? encodeCursor(Math.max(0, offset - limit)) : null, nextCursor: next < result.total ? encodeCursor(next) : null };
  }
  async function catalog(gameValue, poolValue) { const game = normalizeGame(gameValue); if (!game) fail(400, "invalid game"); const pool = ["limited", "standard"].includes(poolValue) ? poolValue : null; const key = `${game}:${pool || "all"}`; const cached = catalogCache.get(key); if (cached && cached.expiresAt > Date.now()) return cached.value; const docs = await repository.findCatalog(game, pool); const items = docs.map(serializeCharacter); const weapons = [...new Map(items.filter((item) => item.equipment).map((item) => [item.equipment.slug, item.equipment])).values()]; const value = { game, limited: items.filter((x) => x.pool !== "standard"), standard: items.filter((x) => x.pool === "standard"), weapons }; catalogCache.set(key, { value, expiresAt: Date.now() + 30000 }); return value; }
  async function availability(query) { const game = normalizeGame(query.game); if (!game) fail(400, "invalid game"); const slug = createSlug(query.slug || query.name); if (!slug) return { available: false, slug, reason: "slug is required" }; const existing = await repository.findBySlug(game, slug); const same = existing && String(existing._id) === String(query.id || ""); const current = query.id ? await repository.findById(query.id) : null; const identityChanged = Boolean(current && (current.game !== game || current.slug !== slug)); const references = identityChanged ? await deletionReferences(current) : null; const identityBlocked = Boolean(references && isReferenced(references)); return { available: !existing || same, slug, duplicate: existing && !same ? serializeCharacter(existing) : null, ...(identityBlocked ? { identityBlocked: true, references } : {}) }; }
  async function reorder(payload) { const items = Array.isArray(payload?.items) ? payload.items : []; const now = new Date(); const operations = items.map((item) => { if (!ObjectId.isValid(String(item.id))) fail(400, "invalid character id"); return { updateOne: { filter: { _id: new ObjectId(String(item.id)) }, update: { $set: { order: Number(item.sortOrder ?? item.order ?? 0), updatedAt: now }, $inc: { revision: 1 } } } }; }); const result = await repository.bulkWrite(operations); return { ok: true, updated: result.modifiedCount || 0 }; }
  async function deletionReferences(character) {
    const game = character.game;
    const slug = character.slug;
    const [scoreCounters, rollPool] = await Promise.all([
      options.scoresRepository?.countCharacterReferences?.(game, slug) ?? 0,
      options.rollPoolsService?.get?.(game) ?? null,
    ]);
    const inRoster = Boolean(character.rosterSelected || rollPool?.limited?.includes(slug) || rollPool?.standard?.includes(slug));
    const equipmentMapping = Boolean(character.signatureWeapon?.slug);
    return { scoreCounters, roster: inRoster, equipmentMapping };
  }
  function isReferenced(references) {
    return references.scoreCounters > 0 || references.roster || references.equipmentMapping;
  }
  async function bulkPreview(payload) {
    const items = Array.isArray(payload?.items) ? payload.items : [];
    const deleting = payload?.action?.type === "delete";
    if (deleting && items.length > 250) fail(400, "bulk delete is limited to 250 characters at a time");
    const game = normalizeGame(payload?.game);
    const rows = [];
    for (const item of items.slice(0, 250)) {
      const current = await repository.findById(item.id);
      const exists = Boolean(current && (!deleting || current.game === game));
      const conflict = Boolean(exists && item.expectedRevision !== undefined && Number(current.revision || 0) !== Number(item.expectedRevision));
      const references = deleting && exists ? await deletionReferences(current) : null;
      const blocked = Boolean(references && isReferenced(references));
      rows.push({ id: item.id, ok: exists, conflict, ...(deleting ? { blocked, references } : {}) });
    }
    const conflicts = rows.filter((row) => row.conflict).length;
    const errors = rows.filter((row) => !row.ok).length;
    const blocked = rows.filter((row) => row.blocked).length;
    return { rows, summary: { total: rows.length, conflicts, errors, blocked, ready: rows.length - conflicts - errors - blocked } };
  }
  async function bulkApply(payload) {
    if (payload?.confirm !== true) fail(400, "confirm=true is required");
    const deleting = payload?.action?.type === "delete";
    if (deleting && (!Array.isArray(payload.items) || payload.items.length > 250)) fail(400, "bulk delete is limited to 250 characters at a time");
    const preview = await bulkPreview(payload);
    if (preview.summary.conflicts || preview.summary.errors || preview.summary.blocked) fail(409, deleting ? "bulk delete is blocked by references or stale data" : "bulk action contains conflicts", preview);
    if (deleting) {
      const candidates = await Promise.all(payload.items.map(async (item) => {
        const current = await repository.findById(item.id);
        if (!current || current.game !== normalizeGame(payload.game) || Number(current.revision || 0) !== Number(item.expectedRevision)) {
          fail(409, "character changed after delete preview", { id: item.id });
        }
        const references = await deletionReferences(current);
        if (isReferenced(references)) fail(409, "character became referenced after delete preview", { id: item.id, references });
        return item;
      }));
      const deleted = [];
      for (const item of candidates) {
        const result = await repository.deleteById(item.id, Number(item.expectedRevision));
          if (!result.deletedCount) fail(409, "character changed after delete preview", { id: item.id, deleted: deleted.length, deletedIds: deleted });
        deleted.push(item.id);
      }
      return { ok: true, deleted: deleted.length };
    }
    const active = payload?.action?.type === "show";
    const operations = payload.items.map((item) => ({ updateOne: { filter: { _id: new ObjectId(String(item.id)), revision: Number(item.expectedRevision || 0) }, update: { $set: { active, updatedAt: new Date() }, $inc: { revision: 1 } } } }));
    const result = await repository.bulkWrite(operations);
    return { ok: true, updated: result.modifiedCount || 0 };
  }
  async function importPreview(payload) { const mode = payload?.mode || "upsert"; const rows = []; for (const [index, raw] of (payload?.rows || []).slice(0, 250).entries()) { try { const input = characterCreateSchema.parse(importInput(raw, payload?.game)); const existing = await repository.findBySlug(input.game, input.slug); const errors = []; if (mode === "create" && existing) errors.push("slug already exists"); if (mode === "update" && !existing) errors.push("character does not exist"); rows.push({ index, action: existing ? "update" : "create", input, existing: serializeCharacter(existing), changes: getImportChanges(input, existing), errors }); } catch (error) { rows.push({ index, action: "invalid", input: raw, existing: null, changes: [], errors: error?.issues?.map((x) => x.message) || [error.message] }); } } const stable = { game: payload?.game, mode, rows: rows.map(({ input, action, errors }) => ({ input, action, errors })) }; return { rows, previewHash: hash(stable), summary: { total: rows.length, errors: rows.filter((x) => x.errors.length).length } }; }
  async function importApply(payload) { if (payload?.confirm !== true) fail(400, "confirm=true is required"); const preview = await importPreview(payload); const stable = { game: payload?.game, mode: payload?.mode || "upsert", rows: preview.rows.map(({ input, action, errors }) => ({ input, action, errors })) }; if (hash(stable) !== payload.previewHash) fail(409, "preview is stale; run preview again"); if (preview.summary.errors) fail(400, "import contains invalid rows", preview); const now = new Date(); const operations = await Promise.all(preview.rows.map(async (row) => { const fields = await equipmentPatch(row.existing, row.input); return row.action === "create" ? { insertOne: { document: { ...fields, revision: 0, createdAt: now, updatedAt: now } } } : { updateOne: { filter: { game: row.input.game, slug: row.input.slug }, update: { $set: { ...fields, updatedAt: now }, $inc: { revision: 1 } } } }; })); const result = await repository.bulkWrite(operations); return { ok: true, inserted: result.insertedCount || 0, updated: result.modifiedCount || 0 }; }
  async function equipmentMapping(gameValue) {
    const game = normalizeGame(gameValue); if (!game) fail(400, "invalid game");
    const cached = mappingCache.get(game); if (cached?.expiresAt > Date.now()) return cached.value;
    const docs = await repository.findAllByGame(game);
    const mapping = Object.fromEntries(docs.map((doc) => [doc.slug, doc.signatureWeapon?.slug || ""]));
    const value = { game, mapping, revision: docs.reduce((sum, doc) => sum + Number(doc.revision || 0), 0), updatedAt: docs.map((x) => x.updatedAt).filter(Boolean).sort((a,b) => new Date(b).getTime() - new Date(a).getTime())[0] || null };
    mappingCache.set(game, { value, expiresAt: Date.now() + 2000 }); return value;
  }
  async function patchEquipmentMapping(gameValue, payload) {
    const current = await equipmentMapping(gameValue);
    if (payload?.expectedRevision !== undefined && Number(payload.expectedRevision) !== current.revision) fail(409, "equipment mapping changed", current);
    const docs = await repository.findAllByGame(current.game);
    const byKey = new Map(docs.flatMap((doc) => [[doc.slug, doc], [doc.name, doc]]));
    const prepared = [];
    for (const op of payload?.operations || []) {
      const doc = byKey.get(String(op.character || "").trim());
      if (!doc) fail(400, "unknown character");
      const slug = createSlug(op.equipmentId);
      const next = op.operation === "unset" ? null : { slug, name: doc.signatureWeapon?.slug === slug ? doc.signatureWeapon.name : String(op.equipmentId).replace(/-/g, " "), relation: "signature" };
      prepared.push({ doc, patch: await equipmentPatch(doc, { equipment: next }) });
    }
    for (const { doc, patch } of prepared) {
      if (!await repository.updateById(String(doc._id), { ...patch, updatedAt: new Date() }, Number(doc.revision || 0))) {
        invalidate(current.game); fail(409, "equipment mapping changed");
      }
    }
    invalidate(current.game); return equipmentMapping(current.game);
  }
  return { create, update, list, catalog, availability, reorder, bulkPreview, bulkApply, importPreview, importApply, equipmentMapping, patchEquipmentMapping, invalidate,
    async setStatus(id, payload) { return update(id, { active: payload?.isActive ?? payload?.active ?? payload?.action === "show", expectedRevision: payload?.expectedRevision }); },
    async remove(id) {
      const current = await repository.findById(id);
      if (!current) fail(404, "character not found");
      const references = await deletionReferences(current);
      if (isReferenced(references)) fail(409, "character is still referenced; archive or unlink it first", { references });
      const result = await repository.deleteById(id, Number(current.revision || 0));
      if (!result.deletedCount) fail(409, "character changed before deletion");
      return { ok: true };
    },
  };
}
