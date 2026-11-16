import { canonicalGameId } from '../../src/shared/lib/gameIds.js';
export function normalizeDisplayName(value) { return String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " "); }
export function createSlug(value) {
  return String(value ?? "").normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-+/g, "-");
}
export function isCanonicalSlug(value) { return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value ?? "")); }
export const normalizeGame = canonicalGameId;
