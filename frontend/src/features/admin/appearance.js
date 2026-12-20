import { GAME_IDS as GAMES } from "../../../../shared/games/ids.js";
export { GAMES };
export const ADMIN_DENSITY = "comfortable";
export function readAdminGame(getStorage, search = "") {
  const requested = new URLSearchParams(search).get("game");
  if (GAMES.includes(requested)) return requested;
  try { const stored = getStorage().getItem("rebuild:admin-game"); return GAMES.includes(stored) ? stored : "gi"; }
  catch { return "gi"; }
}
