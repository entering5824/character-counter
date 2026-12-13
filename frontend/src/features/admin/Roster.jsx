import { translate } from "../../shared/i18n/language.js";
import { useEffect, useState } from "react";
import { request, ApiError } from "../../shared/management/api.js";
import { isManagedCharacter } from "./roster-order.js";

const GAMES = ["gi", "hsr", "zzz", "ww"];

export default function Roster({ auth, onClose, settingsOnly = false, initialGame, onGameChange, onState }) {
  const [game, setGame] = useState(() => GAMES.includes(initialGame) ? initialGame : GAMES.includes(new URLSearchParams(window.location.search).get("game")) ? new URLSearchParams(window.location.search).get("game") : "gi");
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [draggedSlug, setDraggedSlug] = useState("");
  const dirty = Boolean(data && JSON.stringify(data.selected) !== JSON.stringify(draft));
  useEffect(() => { if (initialGame && initialGame !== game) { setLoading(true); setData(null); setError(""); setGame(initialGame); } }, [game, initialGame]);
  useEffect(() => { onState?.({ dirty, saving }); return () => onState?.({ dirty: false, saving: false }); }, [dirty, onState, saving]);
  useEffect(() => {
    const controller = new AbortController();
    request(`${settingsOnly ? "/api/settings/roster" : "/api/admin/roster"}?game=${game}`, { token: auth.token, signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) { setData(result); setDraft(result.selected); }
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 403 ? translate("Tài khoản không có quyền quản lý roster.") : translate("Không tải được roster.")); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game, settingsOnly, version]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function mayLeave() { return !saving && (!dirty || window.confirm(translate("Bỏ thay đổi roster chưa lưu?"))); }
  function switchGame(next) { if (next !== game) onGameChange?.(next); }
  function cancel() { if (mayLeave()) onClose(); }
  function toggle(slug) { setDraft((current) => current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]); }
  function reorderVisible(sourceSlug, targetSlug) {
    setDraft((current) => {
      const visible = current.filter((slug) => settingsOnly || isManagedCharacter(data?.characters?.find((item) => item.slug === slug)));
      const from = visible.indexOf(sourceSlug); const to = visible.indexOf(targetSlug);
      if (from < 0 || to < 0 || from === to) return current;
      visible.splice(from, 1); visible.splice(to, 0, sourceSlug);
      let index = 0;
      return current.map((slug) => settingsOnly || isManagedCharacter(data?.characters?.find((item) => item.slug === slug)) ? visible[index++] : slug);
    });
  }
  function move(slug, delta) {
    const visible = draft.filter((value) => settingsOnly || isManagedCharacter(data?.characters?.find((item) => item.slug === value)));
    const index = visible.indexOf(slug);
    if (index >= 0 && visible[index + delta]) reorderVisible(slug, visible[index + delta]);
  }
  function moveBefore(sourceSlug, targetSlug) { reorderVisible(sourceSlug, targetSlug); setDraggedSlug(""); }
  async function save() {
    if (!data || !dirty || saving) return;
    setSaving(true); setError("");
    try {
      const endpoint = settingsOnly ? `/api/settings/roster/${game}` : `/api/admin/roster-assets/selection/${game}`;
      const result = await request(endpoint, { token: auth.token, method: "PATCH", body: { selected: draft, expectedRevision: data.revision } });
      setData((current) => ({ ...current, ...result })); setDraft(result.selected);
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? translate("Roster đã thay đổi ở nơi khác. Hãy tải lại trước khi lưu.") : translate("Không lưu được roster. Thay đổi vẫn được giữ trên màn hình."));
    } finally { setSaving(false); }
  }
  const bySlug = new Map((data?.characters || []).map((item) => [item.slug, item]));
  const selected = draft.map((slug) => bySlug.get(slug)).filter((item) => item && (settingsOnly || isManagedCharacter(item)));
  const remaining = (data?.characters || []).filter((item) => !draft.includes(item.slug) && (settingsOnly || isManagedCharacter(item)));
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><span aria-current="page">{settingsOnly ? translate("Cài đặt") : "Roster"}</span></nav></aside><div className="admin-workspace"><header className="admin-top"><span>Roster · {game.toUpperCase()}</span><span>{auth.user.username}</span></header><main className="admin-main"><button className="admin-link" onClick={cancel}>← {settingsOnly ? translate("Cài đặt") : translate("Quản lý nhân vật")}</button><div className="admin-page-title"><div><h1>{translate("Đội hình Home & OBS")}</h1><p>{translate("Kéo thả để sắp xếp, hoặc dùng nút lên/xuống. Thay đổi áp dụng cho Dashboard và Overlay OBS.")}</p></div><div className="editor-actions"><button className="admin-secondary" disabled={!dirty || saving} onClick={() => setDraft(data.selected)}>{translate("Hủy thay đổi")}</button><button className="primary" disabled={!dirty || saving} onClick={save}>{saving ? translate("Đang lưu…") : translate("Lưu thay đổi")}</button></div></div><div className="admin-toolbar"><div className="admin-games" role="group" aria-label={translate("Chọn game")}>{GAMES.map((id) => <button key={id} aria-pressed={game === id} disabled={saving} onClick={() => switchGame(id)}>{id.toUpperCase()}</button>)}</div><button className="admin-secondary" disabled={saving} onClick={() => { if (mayLeave()) { setLoading(true); setData(null); setError(""); setVersion((v) => v + 1); } }}>{translate("Tải lại")}</button></div>{error && <p className="admin-error" role="alert">{error}</p>}{loading ? <p role="status">{translate("Đang tải roster…")}</p> : data && <>{!settingsOnly && draft.some((slug) => !isManagedCharacter(bySlug.get(slug))) && <p>{translate("Nhân vật 4★ đã chọn được ẩn khỏi danh sách và vẫn được giữ trong đội hình.")}</p>}<h2 className="roster-subtitle">{translate("Đang chọn ·")} {selected.length}</h2><div className="roster-list">{selected.length ? selected.map((item, index) => <div className={`roster-row${draggedSlug === item.slug ? " is-dragged" : ""}`} key={item.slug} draggable={!saving} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDraggedSlug(item.slug); }} onDragEnd={() => setDraggedSlug("")} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); moveBefore(draggedSlug, item.slug); }}><span>{index + 1}</span><strong>{item.name}</strong><button disabled={saving || index === 0} aria-label={translate("Đưa {} lên", item.name)} onClick={() => move(item.slug, -1)}>↑</button><button disabled={saving || index === selected.length - 1} aria-label={translate("Đưa {} xuống", item.name)} onClick={() => move(item.slug, 1)}>↓</button><button disabled={saving} onClick={() => toggle(item.slug)}>{translate("Bỏ chọn")}</button></div>) : <p className="admin-empty">{translate("Chưa chọn nhân vật nào.")}</p>}</div><h2 className="roster-subtitle">{translate("Nhân vật khác")}</h2><div className="roster-list">{remaining.map((item) => <div className="roster-row" key={item.slug}><strong>{item.name}</strong><button disabled={saving || (!item.active && !data.selected.includes(item.slug))} onClick={() => toggle(item.slug)}>{item.active || data.selected.includes(item.slug) ? translate("Thêm") : translate("Đang ẩn")}</button></div>)}</div></>}</main></div></div>;
}
