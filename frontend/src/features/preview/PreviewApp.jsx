import { GAME_IDS as GAMES } from "../../../../shared/games/ids.js";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../shared/management/api.js";
import { readPending, sendMutation } from "../../shared/management/pendingMutation.js";
import { Box, Users, LogOut, Search, Sparkles, RefreshCw } from "lucide-react";

const TOKEN_KEY = "rebuild:auth-token";
const SUMMARY = [["win", "Win", "Thắng nhân vật giới hạn"], ["lose", "Loss", "Lệch nhân vật"], ["noDoi", "Nổ đôi", "Hai nhân vật trong một lượt"], ["noBa", "Nổ ba", "Ba nhân vật trong một lượt"]];

import VerificationNotice from "../auth/VerificationNotice.jsx";
import { useTurnstile } from "../../shared/useTurnstile.js";
function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [challenged, setChallenged] = useState(false);
  const { token, container, reset, retry, failed, siteKey } = useTurnstile("login", challenged, setError);
  async function submit(event) {
    event.preventDefault();
    if (busy || (challenged && !token)) return;
    setBusy(true); setError("");
    try { const result = await api.login(username.trim(), password, token || undefined); localStorage.setItem(TOKEN_KEY, result.token); onLogin(result.token, result.user); }
    catch (failure) {
      if (challenged) reset();
      if (failure.code === "TURNSTILE_REQUIRED") setChallenged(true);
      setError(failure.code === "TURNSTILE_REQUIRED" ? "Vui lòng hoàn tất xác minh bảo mật." : failure instanceof ApiError && failure.status === 401 ? "Sai tài khoản hoặc mật khẩu." : "Không thể đăng nhập. Hãy kiểm tra kết nối và thử lại."); }
    finally { setBusy(false); }
  }
  return <div className="login-page"><form className="login-panel" onSubmit={submit}><Brand /><h1>Đăng nhập</h1><p>Đăng nhập để tiếp tục theo dõi lượt quay của bạn.</p><label>Tên tài khoản<input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} /></label><label>Mật khẩu<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{challenged && <div ref={container} />}
    {challenged && (failed || !siteKey)
      ? <VerificationNotice retry={siteKey ? retry : undefined} />
      : error && <p role="alert" className="error">{error}</p>}
    <button className="primary" disabled={busy || (challenged && !token)}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button></form></div>;
}

function Brand() { return <div className="brand"><Sparkles size={29} aria-hidden="true" /><span>Character<br /><strong>Counter</strong></span></div>; }

function Stepper({ label, value, disabled, onChange }) {
  return <div className="stepper"><button type="button" aria-label={`Giảm ${label}`} disabled={disabled || value <= 0} onClick={() => onChange(-1)}>−</button><output aria-label={`Số ${label}`}>{value}</output><button type="button" aria-label={`Tăng ${label}`} disabled={disabled} onClick={() => onChange(1)}>+</button></div>;
}

function Portrait({ src }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} /> : <div className="portrait-fallback" aria-hidden="true"><Users size={24} /></div>;
}

function Dashboard({ token, user, onLogout }) {
  const [game, setGame] = useState("gi");
  const [initialPending] = useState(() => {
    try { return { value: readPending(localStorage, user.username, "gi"), error: "" }; }
    catch (failure) { return { value: null, error: failure.message }; }
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => initialPending.error || (initialPending.value ? "Có thay đổi chưa được xác nhận. Gửi lại để đồng bộ an toàn." : ""));
  const [pending, setPending] = useState(initialPending.value);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const load = useCallback(async (signal) => {
    const [state, catalog] = await Promise.all([api.state(token, game, signal), api.catalog(game, signal)]);
    setData({ state, catalog });
  }, [game, token]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([api.state(token, game, controller.signal), api.catalog(game, controller.signal)])
      .then(([state, catalog]) => { if (!controller.signal.aborted) setData({ state, catalog }); })
      .catch((failure) => { if (!controller.signal.aborted && failure.name !== "AbortError") setError("Không tải được bộ đếm. Hãy thử lại."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [game, token]);
  function changeGame(next) {
    if (next === game) return;
    setData(null); setLoading(true); setError("");
    try {
      const saved = readPending(localStorage, user.username, next);
      setPending(saved);
      if (saved) setError("Có thay đổi chưa được xác nhận. Gửi lại để đồng bộ an toàn.");
    } catch (failure) { setPending(null); setError(failure.message); }
    setGame(next);
  }
  async function refresh() {
    setLoading(true); setError("");
    try { await load(); } catch { setError("Không tải được bộ đếm. Hãy thử lại."); } finally { setLoading(false); }
  }
  async function send(item) {
    setBusy(true); setError("");
    let committed = false;
    try {
      await sendMutation({ storage: localStorage, owner: user.username, game, item, send: (next) => next.kind === "reset" ? api.reset(token, game, next) : api.mutate(token, game, next) });
      committed = true;
      setPending(null);
      await load();
    } catch (failure) {
      try { setPending(readPending(localStorage, user.username, game)); } catch { /* Keep the existing warning visible. */ }
      setError(committed ? "Đã lưu thay đổi nhưng không tải lại được dữ liệu." : failure instanceof ApiError && failure.status >= 400 && failure.status < 500 && failure.status !== 429 ? `Không thể lưu: ${failure.message}` : "Chưa xác nhận được thay đổi. Thử gửi lại để đồng bộ an toàn.");
    } finally { setBusy(false); }
  }
  function mutate(key, delta) {
    if (busy || pending) return;
    const item = { owner: user.username, key, delta, clientMutationId: `ctr_${crypto.randomUUID().replaceAll("-", "")}` };
    void send(item);
  }
  function reset(scope) {
    if (busy || pending || !data) return;
    const label = scope === "all" ? "toàn bộ điểm và lịch sử nhân vật, trang bị" : "điểm thắng, lệch, nổ đôi và nổ ba";
    if (!window.confirm(`Đặt lại ${label} của game ${game.toUpperCase()}? Thao tác này không thể hoàn tác.`)) return;
    void send({ kind: "reset", owner: user.username, scope, expectedRevision: Number(data.state.main.revision || 0), clientMutationId: `ctr_${crypto.randomUUID().replaceAll("-", "")}` });
  }
  const scores = data?.state?.main?.scores || {};
  const allCharacters = [...(data?.catalog?.limited || []), ...(data?.catalog?.standard || [])];
  const selected = data?.state?.main?.selected || [];
  const characters = selected.map((slug) => allCharacters.find((item) => item.slug === slug)).filter(Boolean).filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()) && (filter === "all" || item.poolType === filter));
  const disabled = loading || busy || Boolean(pending) || Boolean(error);
  return <div className="app-layout"><aside className="sidebar"><Brand /><nav aria-label="Điều hướng"><span className="nav-active"><Box size={21} /> Bộ đếm</span></nav></aside><div className="workspace"><header className="topbar"><div className="games"><span>Chọn game:</span>{GAMES.map((id) => <button key={id} disabled={busy} aria-pressed={game === id} className={game === id ? "selected" : ""} onClick={() => changeGame(id)}>{id.toUpperCase()}</button>)}</div><div className="account"><span>{user.username}</span><button type="button" aria-label="Đăng xuất" disabled={busy} onClick={onLogout}><LogOut size={18} /></button></div></header><main className="content"><div className="heading"><div><h1><Box aria-hidden="true" /> Bộ đếm</h1><p>Ghi lại kết quả quay nhân vật và trang bị của bạn.</p></div><span className="sync" role="status">{busy ? "Đang lưu…" : pending ? "Có thay đổi đang chờ" : loading ? "Đang tải…" : error ? "Chưa đồng bộ" : "Đã đồng bộ"}</span></div>{error && <div className="notice" role="alert">{error} {pending ? <button disabled={busy} onClick={() => send(pending)}>Gửi lại</button> : <button disabled={busy} onClick={refresh}>Thử lại</button>}</div>}{loading && !data ? <p role="status">Đang tải bộ đếm…</p> : data ? <><section className="summary-grid" aria-label="Kết quả"><div className="reset-actions"><button type="button" disabled={disabled} onClick={() => reset("summary")}>Đặt lại kết quả</button><button type="button" disabled={disabled} onClick={() => reset("all")}>Đặt lại tất cả</button></div><div className="summary-row">{SUMMARY.map(([key, label, description]) => <div className="summary" key={key}><div><h2>{label}</h2><p>{description}</p></div><Stepper label={label} value={Number(scores[key] || 0)} disabled={disabled} onChange={(delta) => mutate(key, delta)} /></div>)}</div></section><section className="roster"><div className="roster-header"><div><h2><Users size={23} aria-hidden="true" /> Danh sách nhân vật</h2><p>Nhân vật được chọn trong roster hiện tại.</p></div><div className="filters"><label><Search size={18} /><span className="sr-only">Tìm nhân vật</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm nhân vật…" /></label><label><span className="sr-only">Lọc nhóm nhân vật</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Tất cả nhân vật</option><option value="limited">Giới hạn</option><option value="standard">Thường</option></select></label></div></div>{characters.length ? <div className="character-grid">{characters.map((character) => <article className="character" key={character.slug}><Portrait key={`${character.slug}:${character.image || ""}`} src={character.image} /><div className="character-info"><h3 title={character.name}>{character.name}</h3><Stepper label={character.name} value={Number(scores[character.slug] || 0)} disabled={disabled} onChange={(delta) => mutate(character.slug, delta)} />{character.equipment && <div className="weapon"><span title={character.equipment.name}>{character.equipment.name}</span><Stepper label={character.equipment.name} value={Number(scores[`eq:${character.equipment.slug}`] || 0)} disabled={disabled} onChange={(delta) => mutate(`eq:${character.equipment.slug}`, delta)} /></div>}</div></article>)}</div> : <div className="empty">{selected.length ? "Không tìm thấy nhân vật phù hợp." : "Roster chưa có nhân vật được chọn."}</div>}<footer>Tổng: {characters.length} nhân vật <button type="button" onClick={refresh} disabled={busy}><RefreshCw size={15} /> Tải lại</button></footer></section></> : null}</main></div></div>;
}

export default function App() {
  const [auth, setAuth] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [connectionError, setConnectionError] = useState(false);
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;
    let active = true;
    api.session(token).then(result => { if (active) setAuth({ token, user: result.user }); })
      .catch(error => { if (active) { if (error instanceof ApiError && error.status === 401) localStorage.removeItem(TOKEN_KEY); else setConnectionError(true); } })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);
  async function retryVerification() {
    const token = localStorage.getItem(TOKEN_KEY);
    setConnectionError(false);
    if (!token) { setAuth(null); setChecking(false); return; }
    setChecking(true);
    try { const result = await api.session(token); setAuth({ token, user: result.user }); }
    catch (error) { if (error instanceof ApiError && error.status === 401) localStorage.removeItem(TOKEN_KEY); else setConnectionError(true); }
    finally { setChecking(false); }
  }
  async function logout() {
    try { await api.logout(auth.token); } catch { /* Local logout remains possible offline. */ }
    localStorage.removeItem(TOKEN_KEY); setAuth(null);
  }
  if (checking) return <div className="login-page" role="status">Đang xác minh phiên…</div>;
  if (connectionError) return <div className="login-page"><div><p role="alert">Không thể kết nối để kiểm tra phiên.</p><button className="primary" onClick={retryVerification}>Thử lại</button></div></div>;
  return auth ? <Dashboard token={auth.token} user={auth.user} onLogout={logout} /> : <Login onLogin={(token, user) => setAuth({ token, user })} />;
}
