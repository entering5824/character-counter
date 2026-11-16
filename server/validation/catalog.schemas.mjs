import { z } from "zod";
import { createSlug, isCanonicalSlug, normalizeDisplayName } from "../utils/slug.mjs";
import { CHARACTER_POOLS } from "../terminology.mjs";
import { gameSchema, slugSchema } from "./common.schemas.mjs";

const equipmentSchema = z.object({
  slug: slugSchema,
  name: z.string().transform(normalizeDisplayName).pipe(z.string().min(1).max(160)),
  relation: z.enum(["signature", "representative"]).default("signature"),
}).nullable().default(null);
const imagePathSchema = z.string().trim().max(500).refine((path) => !path || (!path.startsWith("/") && !path.includes("\\") && !path.split("/").some((part) => !part || part === "." || part === "..")), "Invalid storage path").nullable();
const signatureSchema = z.object({ slug: slugSchema, name: z.string().trim().min(1).max(160), imagePath: imagePathSchema.optional() }).nullable();

export const characterCreateSchema = z.object({
  game: gameSchema,
  slug: z.string().optional(),
  name: z.string().transform(normalizeDisplayName).pipe(z.string().min(1).max(120)),
  aliases: z.array(z.string().transform(normalizeDisplayName)).default([]),
  rarity: z.coerce.number().int().min(1).max(10).nullable().default(null),
  pool: z.enum(Object.values(CHARACTER_POOLS)).default(CHARACTER_POOLS.UNKNOWN),
  poolType: z.enum([CHARACTER_POOLS.STANDARD, CHARACTER_POOLS.LIMITED]).optional(),
  order: z.coerce.number().int().default(0),
  sortOrder: z.coerce.number().int().optional(),
  equipment: equipmentSchema,
  imagePath: imagePathSchema.optional(),
  signatureWeapon: signatureSchema.optional(),
  active: z.boolean().default(true),
  isActive: z.boolean().optional(),
}).transform((value) => ({
  game: value.game,
  slug: createSlug(value.slug || value.name),
  name: value.name,
  aliases: [...new Set(value.aliases.filter(Boolean))],
  rarity: value.rarity,
  pool: value.poolType || value.pool,
  order: value.sortOrder ?? value.order,
  equipment: value.equipment,
  imagePath: value.imagePath ?? null,
  signatureWeapon: value.signatureWeapon ?? (value.equipment ? { slug: value.equipment.slug, name: value.equipment.name, imagePath: null } : null),
  active: value.isActive ?? value.active,
}));

export const characterPatchSchema = z.object({
  game: gameSchema.optional(),
  slug: z.string().transform(createSlug).refine(isCanonicalSlug).optional(),
  name: z.string().transform(normalizeDisplayName).pipe(z.string().min(1).max(120)).optional(),
  aliases: z.array(z.string().transform(normalizeDisplayName)).optional(),
  rarity: z.coerce.number().int().min(1).max(10).nullable().optional(),
  pool: z.enum(Object.values(CHARACTER_POOLS)).optional(),
  poolType: z.enum([CHARACTER_POOLS.STANDARD, CHARACTER_POOLS.LIMITED]).optional(),
  order: z.coerce.number().int().optional(),
  sortOrder: z.coerce.number().int().optional(),
  equipment: equipmentSchema.optional(),
  imagePath: imagePathSchema.optional(),
  signatureWeapon: signatureSchema.optional(),
  active: z.boolean().optional(),
  isActive: z.boolean().optional(),
  characterAssetPath: z.string().trim().min(1).max(500).refine((path) => !path.startsWith("/") && !path.includes("\\") && !path.split("/").some((part) => !part || part === "." || part === ".."), "Invalid storage path").optional(),
  expectedRevision: z.coerce.number().int().min(0).optional(),
}).transform((value) => {
  const result = { ...value };
  if (value.poolType !== undefined) result.pool = value.poolType;
  if (value.sortOrder !== undefined) result.order = value.sortOrder;
  if (value.isActive !== undefined) result.active = value.isActive;
  delete result.poolType;
  delete result.sortOrder;
  delete result.isActive;
  return result;
});
