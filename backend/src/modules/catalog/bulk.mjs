import { createHash } from "node:crypto";
import { canonicalGame } from "../read/read-model.mjs";
import { createAdminCatalogRepository, slugify } from "./admin-catalog.mjs";

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function normalizeEquipment(value) {
  if (value === null) return null;
  const slug = slugify(value?.slug);
  const name = typeof value?.name === "string" ? value.name.trim() : "";
  if (!slug || !name || name.length > 160) fail(400, "invalid equipment mapping");
  return { slug, name };
}

export function createBulkCatalog({ repository, transaction }) {
  async function reorder(payload) {
    const game = canonicalGame(payload?.game);
    const poolType = payload?.poolType;
    const items = payload?.items;
    if (!game || !["limited", "standard", "event", "unknown"].includes(poolType) || !Array.isArray(items) || !items.length || items.length > 1000 || items.some((item) => typeof item?.id !== "string" || !item.id || !Number.isSafeInteger(item.expectedRevision) || item.expectedRevision < 0 || !Number.isSafeInteger(item.order)) || new Set(items.map((item) => item.id)).size !== items.length || new Set(items.map((item) => item.order)).size !== items.length) fail(400, "invalid catalog reorder request");
    return transaction(async (repo) => {
      const currentItems = [];
      for (const item of items) {
        const current = await repo.findById(item.id);
        if (!current || current.game !== game || current.pool !== poolType || Number(current.revision || 0) !== item.expectedRevision) fail(409, "catalog changed before reorder", { id: item.id });
        currentItems.push({ item, current });
      }
      const updatedAt = new Date();
      for (const { item, current } of currentItems) {
        if (current.order === item.order) continue;
        const saved = await repo.update(item.id, current.revision, { order: item.order, updatedAt });
        if (!saved) fail(409, "catalog changed during reorder", { id: item.id });
      }
      return { ok: true, updated: currentItems.filter(({ item, current }) => current.order !== item.order).length };
    });
  }
  async function preview(payload, repo = repository) {
    const game = canonicalGame(payload?.game);
    const action = payload?.action?.type;
    const items = payload?.items;
    const equipmentMode = payload?.action?.mode;
    let equipment = null;
    if (action === "equipment") {
      if (!["assign", "clear", "restore"].includes(equipmentMode)) fail(400, "invalid bulk equipment action");
      if (equipmentMode === "assign") equipment = normalizeEquipment(payload?.action?.equipment);
    }
    if (!game || !["show", "hide", "delete", "equipment"].includes(action) || !Array.isArray(items) || !items.length || items.length > 250 || items.some((item) => typeof item?.id !== "string" || !item.id || !Number.isSafeInteger(item.expectedRevision) || item.expectedRevision < 0 || (action === "equipment" && equipmentMode === "restore" && item.equipment !== null && item.equipment === undefined)) || new Set(items.map((item) => item.id)).size !== items.length) fail(400, "invalid bulk request");
    const rows = [];
    for (const item of items) {
      const current = await repo.findById(item.id);
      const exists = Boolean(current && current.game === game);
      const conflict = Boolean(exists && Number(current.revision || 0) !== item.expectedRevision);
      const references = exists && action === "delete" ? await repo.references(current) : null;
      const blocked = references ? references.scores > 0 || references.roster || references.equipment : false;
      const mapping = exists ? current.signatureWeapon || null : null;
      const nextEquipment = equipmentMode === "clear" ? null : equipmentMode === "restore" ? normalizeEquipment(item.equipment) : equipment;
      rows.push({ id: item.id, name: exists ? current.name : null, ok: exists, conflict, active: exists ? current.active !== false : null, expectedRevision: item.expectedRevision, ...(action === "equipment" ? { currentEquipment: mapping ? { slug: mapping.slug, name: mapping.name } : null, nextEquipment } : {}), ...(references ? { references, blocked } : {}) });
    }
    const summary = { total: rows.length, conflicts: rows.filter((row) => row.conflict).length, errors: rows.filter((row) => !row.ok).length, blocked: rows.filter((row) => row.blocked).length };
    return { rows, summary, previewHash: hash({ game, action: action === "equipment" ? { type: action, mode: equipmentMode, equipment } : { type: action }, rows }) };
  }
  async function apply(payload) {
    if (payload?.confirm !== true || typeof payload.previewHash !== "string") fail(400, "confirmed preview is required");
    return transaction(async (repo) => {
      const result = await preview(payload, repo);
      const stableAction = payload.action?.type === "equipment" ? { type: "equipment", mode: payload.action.mode, equipment: payload.action.mode === "assign" ? normalizeEquipment(payload.action.equipment) : null } : { type: payload.action?.type };
      if (result.previewHash !== payload.previewHash || result.summary.conflicts || result.summary.errors || result.summary.blocked) fail(409, "bulk preview is stale, blocked or contains conflicts");
      if (stableAction.type === "equipment") {
        for (const row of result.rows) {
          const current = await repo.findById(row.id);
          const nextEquipment = stableAction.mode === "clear" ? null : stableAction.mode === "restore" ? row.nextEquipment : stableAction.equipment;
          const signatureWeapon = nextEquipment ? { ...nextEquipment, imagePath: current.signatureWeapon?.slug === nextEquipment.slug ? current.signatureWeapon.imagePath ?? null : null } : null;
          const saved = await repo.update(row.id, current.revision, { signatureWeapon, updatedAt: new Date() });
          if (!saved) fail(409, "character changed during bulk equipment update");
        }
        return { ok: true, updated: result.rows.length };
      }
      if (payload.action.type === "delete") {
        for (const row of result.rows) {
          const current = await repo.findById(row.id);
          const refs = current && current.game === canonicalGame(payload.game) ? await repo.references(current) : null;
          if (!current || current.game !== canonicalGame(payload.game) || Number(current.revision || 0) !== row.expectedRevision || !refs || refs.scores > 0 || refs.roster || refs.equipment) fail(409, "character became referenced or changed after delete preview", { id: row.id, references: refs });
          const deleted = await repo.delete(row.id, row.expectedRevision);
          if (!deleted?.deletedCount) fail(409, "character changed during deletion", { id: row.id });
        }
        return { ok: true, deleted: result.rows.length };
      }
      const active = payload.action.type === "show";
      for (const row of result.rows) {
        const current = await repo.findById(row.id);
        const saved = await repo.update(row.id, current.revision, { active, updatedAt: new Date() });
        if (!saved) fail(409, "character changed during bulk update");
      }
      return { ok: true, updated: result.rows.length };
    });
  }
  return { preview, apply, reorder };
}

export function createBulkCatalogService(db, client) {
  return createBulkCatalog({ repository: createAdminCatalogRepository(db), transaction: async (callback) => {
    const session = client.startSession();
    try { return await session.withTransaction(() => callback(createAdminCatalogRepository(db, session))); }
    finally { await session.endSession(); }
  } });
}
