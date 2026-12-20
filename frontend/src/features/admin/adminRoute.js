const GAME_IDS = new Set(["gi", "hsr", "ww", "zzz"]);
export function parseAdminRoute(pathname = window.location.pathname) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "admin") return null;

  const [, game, section] = parts;
  if (!game || !section) return parts.length === 1 ? null : { view: "invalid", game: "zzz" };
  if (section !== "roster") return { view: "invalid", game };
  return { view: "roster", game };
}

export function buildAdminPath({ game = "zzz" }) {
  if (!GAME_IDS.has(game)) game = "zzz";
  return `/admin/${game}/roster`;
}
