import { useEffect } from "react";
import { Link, useMatch, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/shared/components/UiPrimitives.jsx";
import RosterAssetsWorkspace from "./RosterAssetsWorkspace.jsx";
import CharacterCatalogManager from "./CharacterCatalogManager.jsx";
import AdminShell from "@/features/shell/AdminShell.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { getGameConfig } from "@/shared/lib/games/registry.js";

export default function AdminCharactersScreen() {
  const { game } = useParams();
  const section = useMatch("/admin/characters/:game/roster") ? "roster" : "catalog";
  const [searchParams] = useSearchParams();
  const { gameId, setGameId } = useGame();
  const config = getGameConfig(game);

  useEffect(() => {
    if (gameId !== game) setGameId(game);
  }, [game, gameId, setGameId]);

  return (
    <AdminShell
      title={section === "catalog" ? "Quản lý nhân vật" : "Roster & Hình ảnh"}
      subtitle={section === "catalog" ? `Danh mục nhân vật · ${config.label}` : `Roster Home / OBS, weapon signature và hình ảnh · ${config.label}`}
      gameId={game}
      routeBase="/admin/characters"
      routeSuffix={section}
      actions={(
        <Button onClick={() => window.dispatchEvent(new CustomEvent("cc:open-obs-help"))} label="Hướng dẫn" />
      )}
    >
      <nav className="flex flex-wrap gap-3" aria-label="Quản trị nhân vật">
        <Link className="cc-setting-action" aria-current={section === "catalog" ? "page" : undefined} to={`/admin/characters/${game}/catalog${searchParams.size ? `?${searchParams}` : ""}`}>Quản lý nhân vật</Link>
        <Link className="cc-setting-action" aria-current={section === "roster" ? "page" : undefined} to={`/admin/characters/${game}/roster${searchParams.size ? `?${searchParams}` : ""}`}>Roster &amp; Hình ảnh</Link>
      </nav>
      {section === "catalog" ? <CharacterCatalogManager key={game} gameId={game} /> : <RosterAssetsWorkspace key={game} gameId={game} />}
    </AdminShell>
  );
}
