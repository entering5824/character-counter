import { GAME_IDS as GAMES } from "../../../../shared/games/ids.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { translate } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { useAuth } from "../auth/AuthProvider.jsx";
import { useGame } from "../../shared/lib/games/GameContext.jsx";
import { getGameUiMeta } from "../../shared/lib/games/ui.js";
import { AppearanceProvider, useAppearance } from "./AppearanceContext.jsx";
import { buildAdminPath, parseAdminRoute } from "./adminRoute.js";
import { setAdminHistoryGuard } from "./historyGuard.js";
import Roster from "./Roster.jsx";
import "../../shared/management/styles.css";
import "./admin.css";

const currentAdminIndex = (state = window.history.state) => Number(state?.usr?.adminIndex ?? state?.adminIndex ?? 0);

function AdminWorkspace({ user, logout }) {
  const navigate = useNavigate();
  const { game: appearanceGame, setGame: setAppearanceGame } = useAppearance();
  const { gameId, setGameId } = useGame();
  const [game, setGame] = useState(() => parseAdminRoute(window.location.pathname)?.game || appearanceGame);
  const [rosterQuery, setRosterQuery] = useState("");
  const rosterState = useRef({ dirty: false, saving: false });
  const historyRoute = useRef({ index: currentAdminIndex(), url: `${window.location.pathname}${window.location.search}` });
  const onRosterState = useCallback((state) => { rosterState.current = state; }, []);
  const mayLeaveRoster = useCallback(() => !rosterState.current.saving &&
    (!rosterState.current.dirty || window.confirm(translate("Bỏ thay đổi đội hình chưa lưu?"))), []);

  useEffect(() => {
    setAppearanceGame(game);
    if (gameId !== game) setGameId(game);
  }, [game, gameId, setAppearanceGame, setGameId]);

  useEffect(() => {
    return setAdminHistoryGuard(() => mayLeaveRoster() ? null : {
      url: historyRoute.current.url,
      state: { ...window.history.state, usr: { ...window.history.state?.usr, adminIndex: historyRoute.current.index } },
    });
  }, [mayLeaveRoster]);

  useEffect(() => {
    function handlePopState(event) {
      const target = parseAdminRoute(window.location.pathname);
      if (!target || target.view === "invalid") return;
      setGame(target.game);
      historyRoute.current = { index: currentAdminIndex(event.state), url: `${window.location.pathname}${window.location.search}` };
    }
    window.addEventListener("popstate", handlePopState, true);
    return () => window.removeEventListener("popstate", handlePopState, true);
  }, []);

  function changeGame(next) {
    if (next === game || !mayLeaveRoster()) return;
    const index = currentAdminIndex() + 1;
    const url = buildAdminPath({ game: next });
    setGame(next);
    historyRoute.current = { index, url };
    navigate(url, { state: { adminIndex: index } });
  }
  function dashboard() { if (mayLeaveRoster()) navigate("/"); }
  function signOut() { if (mayLeaveRoster()) logout(); }
  const selectedGame = getGameUiMeta(game);
  const auth = { user, token: user.token };

  return <div className="admin-app-shell">
    <header className="admin-topnav">
      <div className="admin-topnav__identity">
        <button type="button" className="admin-topnav__dashboard" onClick={dashboard}>← Dashboard</button>
        <span className="admin-topnav__divider" aria-hidden="true" />
        <span className="admin-topnav__brand"><strong>Character Counter</strong><small>ADMIN WORKSPACE</small></span>
      </div>
      <label className="admin-topnav__game">
        <span className="sr-only">{translate("Chọn game")}</span>
        {selectedGame.logo ? <img src={selectedGame.logo} alt="" /> : null}
        <select value={game} onChange={(event) => changeGame(event.target.value)} aria-label={translate("Chọn game")}>
          {GAMES.map((id) => <option key={id} value={id}>{id.toUpperCase()}</option>)}
        </select>
        <span aria-hidden="true">⌄</span>
      </label>
      <nav className="admin-topnav__links" aria-label={translate("Khu vực quản trị")}>
        <button type="button" aria-current="page" className="admin-nav-button">{translate("Đội hình")}</button>
      </nav>
      <div className="admin-topnav__account">
        <LanguageSwitch />
        <span title={user.username}>{user.username}</span>
        <button className="admin-topnav__logout" type="button" onClick={signOut}>{translate("Đăng xuất")}</button>
      </div>
    </header>
    <div className="admin-workspace"><Roster key={game} auth={auth} initialGame={game} onGameChange={changeGame} onState={onRosterState} onClose={dashboard} query={rosterQuery} onQueryChange={setRosterQuery} /></div>
  </div>;
}

function AdminAppContent() {
  const { user, authReady, logout } = useAuth();
  if (!authReady) return <main className="admin-loading" role="status">{translate("Đang xác minh phiên đăng nhập…")}</main>;
  if (!user) return null;
  if (!user.privateCapabilities?.catalog) return <main className="admin-loading"><p role="alert">{translate("Tài khoản không có quyền truy cập quản trị.")}</p><button className="admin-secondary" onClick={logout}>{translate("Đăng xuất")}</button></main>;
  return <AdminWorkspace user={user} logout={logout} />;
}

export default function AdminApp() { return <AppearanceProvider><AdminAppContent /></AppearanceProvider>; }
