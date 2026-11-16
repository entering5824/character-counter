import { z } from "zod";
import { createSlug, isCanonicalSlug, normalizeGame } from "../utils/slug.mjs";

export const gameSchema = z.preprocess(normalizeGame, z.enum(["gi", "hsr", "ww", "zzz"]));
export const slugSchema = z.string().transform(createSlug).refine(isCanonicalSlug, "slug must be kebab-case");
