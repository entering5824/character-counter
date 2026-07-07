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
  const headers = req?.headers ?? {};
  const query = req?.query ?? {};
  return {
    owner: sanitizeScopePart(headers["x-owner"] ?? query.owner, "anonymous"),
    game: sanitizeGame(headers["x-game"] ?? query.game),
  };
}

export function resolveReadScope(requestScope, authUser) {
  return {
    owner: authUser?.username ?? requestScope.owner,
    game: sanitizeGame(requestScope.game),
  };
}
