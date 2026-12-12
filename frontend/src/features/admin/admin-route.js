const GAME_IDS = new Set(["gi", "hsr", "ww", "zzz"]);
const GAME_SECTIONS = new Set(["characters", "roster", "import", "assets", "scores", "backup", "integrity", "health", "settings"]);
const MANAGEMENT_SECTIONS = new Set(["analytics", "operations", "accounts"]);

function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function parseAdminRoute(pathname = window.location.pathname, search = window.location.search, fallbackGame = "zzz") {
  const parts = pathname.split("/").filter(Boolean);
  const params = new URLSearchParams(search);
  if (parts[0] !== "admin") return null;

  if (parts.length === 2 && parts[1] === "accounts") {
    return { view: "management", game: fallbackGame, characterId: "", section: "accounts" };
  }
  if (parts.length === 2 && parts[1] === "analytics") {
    const requested = params.get("section");
    return { view: "management", game: fallbackGame, characterId: "", section: requested === "operations" ? "operations" : "analytics" };
  }

  const [, game, section, ...tail] = parts;
  if (!game || !section) return null;
  const view = section === "characters" ? "catalog" : section;
  if (!GAME_SECTIONS.has(section)) return { view: "invalid", game, characterId: "", section: "" };
  return {
    view,
    game,
    characterId: section === "characters" && tail.length ? safeDecode(tail.join("/")) : "",
    section: section === "settings" && params.get("section") === "appearance" ? "appearance" : "",
  };
}

export function buildAdminPath({ view = "catalog", game = "zzz", characterId = "", section = "" }) {
  if (view === "management") {
    const active = MANAGEMENT_SECTIONS.has(section) ? section : "analytics";
    if (active === "accounts") return "/admin/accounts";
    return active === "operations" ? "/admin/analytics?section=operations" : "/admin/analytics";
  }

  if (!GAME_IDS.has(game)) game = "zzz";
  const routeSection = view === "catalog" ? "characters" : view;
  if (!GAME_SECTIONS.has(routeSection)) return `/admin/${game}/characters`;
  const character = routeSection === "characters" && characterId ? `/${encodeURIComponent(characterId)}` : "";
  const settingsMode = routeSection === "settings" && section === "appearance" ? "?section=appearance" : "";
  return `/admin/${game}/${routeSection}${character}${settingsMode}`;
}
