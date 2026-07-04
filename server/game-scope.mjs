export const ALLOWED_GAMES = Object.freeze(["zzz", "gi", "hsr", "ww"]);
export const DEFAULT_GAME = "zzz";

const allowedGameSet = new Set(ALLOWED_GAMES);

function sanitizeScopePart(value, fallback) {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
}

export function sanitizeGame(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return allowedGameSet.has(normalized) ? normalized : DEFAULT_GAME;
}

export function getScopeFromRequest(req) {
  return {
    owner: sanitizeScopePart(req?.headers?.["x-owner"], "anonymous"),
    poolId: sanitizeScopePart(req?.headers?.["x-pool-id"], "default"),
    game: sanitizeGame(req?.headers?.["x-game"]),
  };
}
