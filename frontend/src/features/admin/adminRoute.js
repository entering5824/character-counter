const GAME_IDS = new Set(["gi", "hsr", "ww", "zzz"]);
const GAME_SECTIONS = new Set(["roster"]);

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function parseAdminRoute(pathname = window.location.pathname, search = window.location.search, fallbackGame = "zzz") {
  const parts = pathname.split("/").filter(Boolean);
  const params = new URLSearchParams(search);
  if (parts[0] !== "admin") return null;

  const [, game, section, ...tail] = parts;
  if (!game || !section) return parts.length === 1 ? null : { view: "invalid", game: fallbackGame, characterId: "", section: "" };
  const view = section === "characters" ? "catalog" : section;
  if (!GAME_SECTIONS.has(section)) return { view: "invalid", game, characterId: "", section: "" };
  return {
    view,
    game,
    characterId: section === "characters" && tail.length ? safeDecode(tail.join("/")) : "",
    section: section === "settings" && params.get("section") === "appearance" ? "appearance" : "",
  };
}

export function buildAdminPath({ view = "roster", game = "zzz" }) {
  if (!GAME_IDS.has(game)) game = "zzz";
  const routeSection = view;
  if (!GAME_SECTIONS.has(routeSection)) return `/admin/${game}/roster`;
  return `/admin/${game}/${routeSection}`;
}
