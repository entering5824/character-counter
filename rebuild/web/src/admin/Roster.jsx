import { useEffect, useState } from "react";
import { request, ApiError } from "../api.js";
import AssetEditor from "./AssetEditor.jsx";
import { isManagedCharacter } from "./roster-order.js";

const GAMES = ["gi", "hsr", "zzz", "ww"];

export default function Roster({ auth, onClose, settingsOnly = false, initialGame }) {
  const [game, setGame] = useState(() => GAMES.includes(initialGame) ? initialGame : GAMES.includes(new URLSearchParams(window.location.search).get("game")) ? new URLSearchParams(window.location.search).get("game") : "gi");
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [assetItem, setAssetItem] = useState(null);
  const [draggedSlug, setDraggedSlug] = useState("");
  const dirty = Boolean(data && JSON.stringify(data.selected) !== JSON.stringify(draft));
  useEffect(() => {
    const controller = new AbortController();
    request(`${settingsOnly ? "/api/settings/roster" : "/api/admin/roster"}?game=${game}`, { token: auth.token, signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) { setData(result); setDraft(result.selected); }
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 403 ? "Tài khoản không có quyền quản lý roster." : "Không tải được roster."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game, settingsOnly, version]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function mayLeave() { return !saving && (!dirty || window.confirm("Bỏ thay đổi roster chưa lưu?")); }
  function switchGame(next) { if (next !== game && mayLeave()) { setLoading(true); setData(null); setError(""); setGame(next); } }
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
      setError(failure instanceof ApiError && failure.status === 409 ? "Roster đã thay đổi ở nơi khác. Hãy tải lại trước khi lưu." : "Không lưu được roster. Thay đổi vẫn được giữ trên màn hình.");
    } finally { setSaving(false); }
  }
  const bySlug = new Map((data?.characters || []).map((item) => [item.slug, item]));
  const selected = draft.map((slug) => bySlug.get(slug)).filter((item) => item && (settingsOnly || isManagedCharacter(item)));
  const remaining = (data?.characters || []).filter((item) => !draft.includes(item.slug) && (settingsOnly || isManagedCharacter(item)));
  function editAssets(item) { if (!settingsOnly && mayLeave()) { if (dirty) setDraft(data.selected); setAssetItem(item); } }
  if (assetItem) return <AssetEditor auth={auth} game={game} item={assetItem} onClose={() => setAssetItem(null)} onSaved={() => { setAssetItem(null); setLoading(true); setData(null); setError(""); setVersion((v) => v + 1); }} />;
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><span aria-current="page">{settingsOnly ? "Cài đặt" : "Roster"}</span></nav></aside><div className="admin-workspace"><header className="admin-top"><span>Roster · {game.toUpperCase()}</span><span>{auth.user.username}</span></header><main className="admin-main"><button className="admin-link" onClick={cancel}>← {settingsOnly ? "Cài đặt" : "Quản lý nhân vật"}</button><div className="admin-page-title"><div><h1>Đội hình Home &amp; OBS</h1><p>Kéo thả để sắp xếp, hoặc dùng nút lên/xuống. Thay đổi áp dụng cho Dashboard và Overlay OBS.</p></div><div className="editor-actions"><button className="admin-secondary" disabled={!dirty || saving} onClick={() => setDraft(data.selected)}>Hủy thay đổi</button><button className="primary" disabled={!dirty || saving} onClick={save}>{saving ? "Đang lưu…" : "Lưu thay đổi"}</button></div></div><div className="admin-toolbar"><div className="admin-games" role="group" aria-label="Chọn game">{GAMES.map((id) => <button key={id} aria-pressed={game === id} disabled={saving} onClick={() => switchGame(id)}>{id.toUpperCase()}</button>)}</div><button className="admin-secondary" disabled={saving} onClick={() => { if (mayLeave()) { setLoading(true); setData(null); setError(""); setVersion((v) => v + 1); } }}>Tải lại</button></div>{error && <p className="admin-error" role="alert">{error}</p>}{loading ? <p role="status">Đang tải roster…</p> : data && <>{!settingsOnly && draft.some((slug) => !isManagedCharacter(bySlug.get(slug))) && <p>Nhân vật 4★ đã chọn được ẩn khỏi danh sách và vẫn được giữ trong đội hình.</p>}<h2 className="roster-subtitle">Đang chọn · {selected.length}</h2><div className="roster-list">{selected.length ? selected.map((item, index) => <div className={`roster-row${draggedSlug === item.slug ? " is-dragged" : ""}`} key={item.slug} draggable={!saving} onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDraggedSlug(item.slug); }} onDragEnd={() => setDraggedSlug("")} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); moveBefore(draggedSlug, item.slug); }}><span>{index + 1}</span><strong>{item.name}</strong>{!settingsOnly && <button disabled={saving} aria-label={`Chỉnh ảnh ${item.name}`} onClick={() => editAssets(item)}>Ảnh</button>}<button disabled={saving || index === 0} aria-label={`Đưa ${item.name} lên`} onClick={() => move(item.slug, -1)}>↑</button><button disabled={saving || index === selected.length - 1} aria-label={`Đưa ${item.name} xuống`} onClick={() => move(item.slug, 1)}>↓</button><button disabled={saving} onClick={() => toggle(item.slug)}>Bỏ chọn</button></div>) : <p className="admin-empty">Chưa chọn nhân vật nào.</p>}</div><h2 className="roster-subtitle">Nhân vật khác</h2><div className="roster-list">{remaining.map((item) => <div className="roster-row" key={item.slug}><strong>{item.name}</strong>{!settingsOnly && <button disabled={saving} aria-label={`Chỉnh ảnh ${item.name}`} onClick={() => editAssets(item)}>Ảnh</button>}<button disabled={saving || (!item.active && !data.selected.includes(item.slug))} onClick={() => toggle(item.slug)}>{item.active || data.selected.includes(item.slug) ? "Thêm" : "Đang ẩn"}</button></div>)}</div></>}</main></div></div>;
}
