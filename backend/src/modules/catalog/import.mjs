import { createHash } from "node:crypto";
import { canonicalGameId as canonicalGame } from "../../../../shared/games/ids.js";
import { createAdminCatalog, createAdminCatalogRepository, parseInput, slugify } from "./admin-catalog.mjs";

const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

function normalizeRow(row, game) {
  if (!row || typeof row !== "object" || Array.isArray(row)) fail(400, "invalid row");
  if (row.game && canonicalGame(row.game) !== game) fail(400, "row belongs to a different game");
  const raw = { game, name: row.name, slug: row.slug || undefined };
  if (row.element !== undefined && row.element !== "") raw.element = row.element;
  for (const key of ["pool", "poolType", "aliases"]) if (row[key] !== undefined && row[key] !== "") raw[key] = row[key];
  for (const key of ["rarity", "order", "sortOrder"]) if (row[key] !== undefined && row[key] !== "") raw[key] = row[key] === null ? null : Number(row[key]);
  if (row.active !== undefined && row.active !== "") {
    if (![true, false, "true", "false"].includes(row.active)) fail(400, "invalid active value");
    raw.active = row.active === true || row.active === "true";
  }
  const hasWeapon = row.equipment !== undefined || row["equipment.slug"] !== undefined || row["equipment.name"] !== undefined || row.equipmentId !== undefined;
  if (hasWeapon) {
    const weaponSlug = row.equipment?.slug || row["equipment.slug"] || row.equipmentId || "";
    const weaponName = row.equipment?.name || row["equipment.name"] || (weaponSlug ? String(weaponSlug).replace(/-/g, " ") : "");
    raw.equipment = weaponSlug ? { slug: weaponSlug, name: weaponName } : null;
  }
  const input = parseInput(raw);
  const slug = slugify(input.slug || input.name);
  if (!input.name || !slug || (input.equipment && !slugify(input.equipment.slug))) fail(400, "name and valid slug are required");
  if (input.poolType !== undefined) input.pool = input.poolType;
  if (input.sortOrder !== undefined) input.order = input.sortOrder;
  delete input.poolType;
  delete input.sortOrder;
  return { ...input, game, slug };
}

export function createCatalogImport({ repository, transaction }) {
  async function preview(payload, repo = repository) {
    const game = canonicalGame(payload?.game);
    const mode = payload?.mode || "upsert";
    if (!game || !["upsert", "create", "update"].includes(mode) || !Array.isArray(payload?.rows) || !payload.rows.length || payload.rows.length > 250) fail(400, "invalid import request");
    const rows = [];
    const seen = new Set();
    for (const [index, raw] of payload.rows.entries()) {
      try {
        const input = normalizeRow(raw, game);
        const existing = await repo.findBySlug(game, input.slug);
        const errors = [];
        if (seen.has(input.slug)) errors.push("duplicate slug in import");
        seen.add(input.slug);
        if (mode === "create" && existing) errors.push("slug already exists");
        if (mode === "update" && !existing) errors.push("character does not exist");
        const current = existing ? { id: String(existing._id), name: existing.name, revision: Number(existing.revision || 0), pool: existing.pool ?? "unknown", element: existing.element ?? null, rarity: existing.rarity ?? null, order: Number(existing.order || 0), active: existing.active !== false, aliases: existing.aliases || [], equipment: existing.signatureWeapon ? { slug: existing.signatureWeapon.slug, name: existing.signatureWeapon.name } : null } : null;
        const changes = current ? ["name", "pool", "element", "rarity", "order", "active", "aliases", "equipment"].filter((key) => input[key] !== undefined && JSON.stringify(input[key]) !== JSON.stringify(current[key])).map((field) => ({ field, from: current[field], to: input[field] })) : [];
        rows.push({ index, action: existing ? "update" : "create", input, existing: current, changes, errors });
      } catch (error) { if (error.status !== 400) throw error; rows.push({ index, action: "invalid", input: null, existing: null, errors: [error.message] }); }
    }
    const summary = { total: rows.length, errors: rows.filter((row) => row.errors.length).length };
    return { rows, summary, previewHash: hash({ game, mode, rows }) };
  }
  async function apply(payload) {
    if (payload?.confirm !== true || typeof payload.previewHash !== "string") fail(400, "confirmed preview is required");
    return transaction(async (repo) => {
      const result = await preview(payload, repo);
      if (result.previewHash !== payload.previewHash) fail(409, "preview is stale; run preview again");
      if (result.summary.errors) fail(400, "import contains invalid rows");
      const catalog = createAdminCatalog({ repository: repo });
      let inserted = 0; let updated = 0;
      for (const row of result.rows) {
        if (row.action === "create") { await catalog.create(row.input); inserted += 1; }
        else { await catalog.update(row.existing.id, { ...row.input, expectedRevision: row.existing.revision }); updated += 1; }
      }
      return { ok: true, inserted, updated };
    });
  }
  return { preview, apply };
}

export function createCatalogImportService(db, client) {
  const repository = createAdminCatalogRepository(db);
  return createCatalogImport({ repository, transaction: async (callback) => {
    const session = client.startSession();
    try { return await session.withTransaction(() => callback(createAdminCatalogRepository(db, session))); }
    finally { await session.endSession(); }
  } });
}
