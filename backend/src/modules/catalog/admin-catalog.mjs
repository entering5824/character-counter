import { canonicalGame, characterView } from "../read/read-model.mjs";
import { ObjectId } from "mongodb";
import { z } from "zod";

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });
const cursorFor = (offset) => Buffer.from(JSON.stringify({ offset })).toString("base64url");
export const slugify = (value) => String(value ?? "").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const displayName = (value) => value.normalize("NFKC").trim().replace(/\s+/g, " ");
const equipmentSchema = z.object({ slug: z.string().min(1).max(160), name: z.string().trim().min(1).max(160) }).nullable();
const imagePathSchema = z.string().trim().max(500).refine((path) => !path || (!path.startsWith("/") && !path.includes("\\") && !path.split("/").some((part) => !part || part === "." || part === "..")), "invalid storage path").nullable();
const signatureSchema = z.object({ slug: z.string().min(1).max(160), name: z.string().trim().min(1).max(160), imagePath: imagePathSchema }).nullable();
const fieldsSchema = z.object({
  game: z.string().optional(), slug: z.string().max(160).optional(),
  name: z.string().transform(displayName).pipe(z.string().min(1).max(120)).optional(),
  aliases: z.array(z.string().transform(displayName)).max(100).optional(),
  element: z.string().trim().max(40).nullable().optional(),
  rarity: z.number().int().min(1).max(10).nullable().optional(),
  pool: z.enum(["limited", "standard", "event", "unknown"]).optional(), poolType: z.enum(["limited", "standard"]).optional(),
  order: z.number().int().optional(), sortOrder: z.number().int().optional(),
  active: z.boolean().optional(), isActive: z.boolean().optional(), equipment: equipmentSchema.optional(),
  imagePath: imagePathSchema.optional(), signatureWeapon: signatureSchema.optional(),
  expectedRevision: z.number().int().min(0).optional(),
});
export function parseInput(input) {
  const parsed = fieldsSchema.safeParse(input);
  if (!parsed.success) throw badRequest("invalid character data");
  return parsed.data;
}
const conflict = (message) => Object.assign(new Error(message), { status: 409 });

export function createAdminCatalog({ repository, assetBaseUrl = /** @type {import("../read/read-model.mjs").AssetSource} */ ("") }) {
  return {
    async create(payload) {
      const input = parseInput(payload);
      const game = canonicalGame(input.game);
      const slug = slugify(input.slug || input.name);
      if (!game || !input.name || !slug) throw badRequest("game, name and slug are required");
      if (await repository.findBySlug(game, slug)) throw conflict("character slug already exists");
      const equipmentSlug = input.equipment ? slugify(input.equipment.slug) : "";
      if (input.equipment && !equipmentSlug) throw badRequest("invalid equipment slug");
      const signatureSlug = input.signatureWeapon ? slugify(input.signatureWeapon.slug) : "";
      if (input.signatureWeapon && !signatureSlug) throw badRequest("invalid equipment slug");
      const now = new Date();
      const doc = { game, slug, name: input.name, aliases: [...new Set((input.aliases || []).filter(Boolean))], element: input.element || null, rarity: input.rarity ?? null, pool: input.poolType || input.pool || "unknown", order: input.sortOrder ?? input.order ?? 0, active: input.isActive ?? input.active ?? true, imagePath: input.imagePath || null, signatureWeapon: input.signatureWeapon !== undefined ? (input.signatureWeapon ? { ...input.signatureWeapon, slug: signatureSlug, imagePath: input.signatureWeapon.imagePath || null } : null) : input.equipment ? { slug: equipmentSlug, name: input.equipment.name, imagePath: null } : null, revision: 0, createdAt: now, updatedAt: now };
      try { const id = await repository.insert(doc); return characterView({ ...doc, _id: id }, assetBaseUrl); }
      catch (error) { if (error.code === 11000) throw conflict("character slug already exists"); throw error; }
    },
    async update(id, payload) {
      const input = parseInput(payload);
      if (input.expectedRevision === undefined) throw badRequest("expectedRevision is required");
      const current = await repository.findById(id);
      if (!current) throw Object.assign(new Error("character not found"), { status: 404 });
      if (Number(current.revision || 0) !== input.expectedRevision) throw conflict("character changed in another session");
      if (input.game !== undefined && !canonicalGame(input.game)) throw badRequest("invalid game");
      if (input.slug !== undefined && !slugify(input.slug)) throw badRequest("invalid slug");
      if ((input.game !== undefined && canonicalGame(input.game) !== current.game) || (input.slug !== undefined && slugify(input.slug) !== current.slug)) throw conflict("changing character identity is not available yet");
      const patch = { updatedAt: new Date() };
      for (const key of ["name", "aliases", "element", "rarity", "pool", "order", "active"]) if (input[key] !== undefined) patch[key] = input[key] ?? null;
      if (input.poolType !== undefined) patch.pool = input.poolType;
      if (input.sortOrder !== undefined) patch.order = input.sortOrder;
      if (input.isActive !== undefined) patch.active = input.isActive;
      if (input.imagePath !== undefined) patch.imagePath = input.imagePath || null;
      if (input.signatureWeapon !== undefined) {
        const weapon = input.signatureWeapon;
        const slug = weapon ? slugify(weapon.slug) : "";
        if (weapon && !slug) throw badRequest("invalid equipment slug");
        patch.signatureWeapon = weapon ? { ...(current.signatureWeapon?.slug === slug ? current.signatureWeapon : {}), slug, name: weapon.name, imagePath: weapon.imagePath || null } : null;
      } else if (input.equipment !== undefined) {
        const weaponSlug = input.equipment ? slugify(input.equipment.slug) : "";
        if (input.equipment && !weaponSlug) throw badRequest("invalid equipment slug");
        patch.signatureWeapon = input.equipment ? { slug: weaponSlug, name: input.equipment.name, imagePath: current.signatureWeapon?.slug === weaponSlug ? current.signatureWeapon.imagePath ?? null : null } : null;
      }
      const saved = await repository.update(id, current.revision, patch);
      if (!saved) throw conflict("character changed in another session");
      return characterView(saved, assetBaseUrl);
    },
    async list(query) {
      const game = canonicalGame(query.game);
      if (!game) throw badRequest("invalid game");
      let offset = 0;
      if (query.cursor) {
        try { offset = JSON.parse(Buffer.from(String(query.cursor), "base64url").toString()).offset; }
        catch { throw badRequest("invalid cursor"); }
        if (!Number.isSafeInteger(offset) || offset < 0) throw badRequest("invalid cursor");
      }
      const limit = Math.max(1, Math.min(100, Number.parseInt(query.limit || "40", 10) || 40));
      const filter = { game };
      if (["limited", "standard"].includes(query.poolType)) filter.pool = query.poolType;
      if (query.status === "active") filter.active = true;
      if (query.status === "hidden") filter.active = false;
      if (query.q) {
        const escaped = String(query.q).trim().slice(0, 120).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        filter.$or = ["name", "slug", "aliases", "signatureWeapon.slug", "signatureWeapon.name"].map((field) => ({ [field]: regex }));
      }
      const { items, total } = await repository.list(filter, offset, limit);
      const next = offset + items.length;
      return { items: items.map((item) => characterView(item, assetBaseUrl)), total, limit, direction: query.direction === "prev" ? "prev" : "next", prevCursor: offset ? cursorFor(Math.max(0, offset - limit)) : null, nextCursor: next < total ? cursorFor(next) : null };
    },
  };
}

export function createAdminCatalogRepository(db, session = null) {
  const collection = db.collection("characters");
  const scores = db.collection("scores");
  const options = session ? { session } : {};
  return {
    findBySlug: (game, slug) => collection.findOne({ game, slug }, options),
    findById: (id) => ObjectId.isValid(String(id)) ? collection.findOne({ _id: new ObjectId(String(id)) }, options) : null,
    async insert(doc) { return (await collection.insertOne(doc, options)).insertedId; },
    update: (id, revision, patch) => ObjectId.isValid(String(id)) ? collection.findOneAndUpdate({ _id: new ObjectId(String(id)), ...(revision === undefined ? { revision: { $exists: false } } : { revision }) }, { $set: patch, $inc: { revision: 1 } }, { ...options, returnDocument: "after", includeResultMetadata: false }) : null,
    async references(character) {
      const slug = character.slug;
      const scoreCount = await scores.countDocuments({ game: character.game, $or: [
        { [`characterScores.${slug}`]: { $exists: true } },
        { "history.standard": { $in: [slug, `character:${slug}`] } },
        { "history.limited": { $in: [slug, `character:${slug}`] } },
      ] }, options);
      const eventReference = !scoreCount && await db.collection("pull_events").findOne({
        game: character.game, entity: { $in: [slug, "character:" + slug] },
      }, { ...options, projection: { _id: 1 } });
      return { scores: eventReference ? 1 : scoreCount, roster: character.rosterSelected === true, equipment: Boolean(character.signatureWeapon?.slug) };
    },
    assetReferences: async (storagePath) => collection.countDocuments({ $or: [{ imagePath: storagePath }, { "signatureWeapon.imagePath": storagePath }] }, options),
    listAssetsByGame: (game) => collection.find({ game }, { ...options, projection: { _id: 0, slug: 1, name: 1, imagePath: 1, "signatureWeapon.slug": 1, "signatureWeapon.name": 1, "signatureWeapon.imagePath": 1 } }).toArray(),
    delete: (id, revision) => ObjectId.isValid(String(id)) ? collection.deleteOne({ _id: new ObjectId(String(id)), ...(revision === 0 ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] } : { revision }) }, options) : null,
    async list(filter, offset, limit) {
      const [items, total] = await Promise.all([
        collection.find(filter).sort({ order: 1, name: 1, _id: 1 }).skip(offset).limit(limit).toArray(),
        collection.countDocuments(filter),
      ]);
      return { items, total };
    },
  };
}
