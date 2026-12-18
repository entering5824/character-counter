import { translate } from "../../shared/i18n/language.js";
import { useEffect, useMemo, useState } from "react";
import { request, ApiError } from "../../shared/management/api.js";
import AdminPortrait from "./AdminPortrait.jsx";
import InactiveAccounts from "./InactiveAccounts.jsx";
import { isManagedCharacter } from "./rosterOrder.js";
import "./Roster.css";

const GAMES = ["gi", "hsr", "zzz", "ww"];

function ArrowIcon({ direction }) {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path d={direction === "up" ? "m5 12 5-5 5 5" : "m5 8 5 5 5-5"} /></svg>;
}

function RosterRow({ item, index, selected, selectedCount = 0, saving, dragged = false, onMove = undefined, onToggle, onDragStart = undefined, onDragEnd = undefined, onDragOver = undefined, onDrop = undefined }) {
  const isHidden = !item.active && !selected;
  return <div
    className={`roster-page__row${dragged ? " is-dragged" : ""}`}
    draggable={selected && !saving}
    onDragStart={selected ? onDragStart : undefined}
    onDragEnd={selected ? onDragEnd : undefined}
    onDragOver={selected ? onDragOver : undefined}
    onDrop={selected ? onDrop : undefined}
  >
    {selected && <span className="roster-page__position" aria-label={translate("Vị trí {}", index + 1)}>{index + 1}</span>}
    <AdminPortrait item={item} compact />
    <span className="roster-page__identity">
      <strong title={item.name}>{item.name}</strong>
      <small>{item.slug}{selected && isHidden ? ` · ${translate("Đang ẩn")}` : ""}</small>
    </span>
    {selected ? <div className="roster-page__row-actions">
      <button type="button" className="roster-page__icon-button" disabled={saving || index === 0} aria-label={translate("Đưa {} lên", item.name)} title={translate("Đưa {} lên", item.name)} onClick={() => onMove(item.slug, -1)}><ArrowIcon direction="up" /></button>
      <button type="button" className="roster-page__icon-button" disabled={saving || index >= selectedCount - 1} aria-label={translate("Đưa {} xuống", item.name)} title={translate("Đưa {} xuống", item.name)} onClick={() => onMove(item.slug, 1)}><ArrowIcon direction="down" /></button>
      <button type="button" className="roster-page__action-button is-remove" disabled={saving} onClick={() => onToggle(item.slug)}>{translate("Bỏ chọn")}</button>
    </div> : <button type="button" className="roster-page__action-button is-add" disabled={saving || isHidden} onClick={() => onToggle(item.slug)}>{isHidden ? translate("Đang ẩn") : translate("Thêm vào đội hình")}</button>}
  </div>;
}

export default function Roster({ auth, onClose, settingsOnly = false, initialGame, onGameChange, onState }) {
  const [game, setGame] = useState(() => GAMES.includes(initialGame) ? initialGame : GAMES.includes(new URLSearchParams(window.location.search).get("game")) ? new URLSearchParams(window.location.search).get("game") : "gi");
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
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
  function switchGame(next) { if (next === game) return; if (onGameChange) onGameChange(next); else if (mayLeave()) setGame(next); }
  function cancel() { if (mayLeave()) onClose?.(); }
  function toggle(slug) { setDraft((current) => current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]); }
  function reorderVisible(sourceSlug, targetSlug) {
    setDraft((current) => {
      const visible = current.filter((slug) => settingsOnly || isManagedCharacter(bySlug.get(slug)));
      const from = visible.indexOf(sourceSlug); const to = visible.indexOf(targetSlug);
      if (from < 0 || to < 0 || from === to) return current;
      visible.splice(from, 1); visible.splice(to, 0, sourceSlug);
      let index = 0;
      return current.map((slug) => settingsOnly || isManagedCharacter(bySlug.get(slug)) ? visible[index++] : slug);
    });
  }
  function move(slug, delta) {
    const visible = draft.filter((value) => settingsOnly || isManagedCharacter(bySlug.get(value)));
    const index = visible.indexOf(slug);
    if (index >= 0 && visible[index + delta]) reorderVisible(slug, visible[index + delta]);
  }
  function moveBefore(sourceSlug, targetSlug) { if (sourceSlug) reorderVisible(sourceSlug, targetSlug); setDraggedSlug(""); }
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

  const bySlug = useMemo(() => new Map((data?.characters || []).map((item) => [item.slug, item])), [data]);
  const selected = draft.map((slug) => bySlug.get(slug)).filter((item) => item && (settingsOnly || isManagedCharacter(item)));
  const remaining = (data?.characters || []).filter((item) => !draft.includes(item.slug) && (settingsOnly || isManagedCharacter(item)));
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredRemaining = normalizedQuery ? remaining.filter((item) => `${item.name} ${item.slug}`.toLocaleLowerCase().includes(normalizedQuery)) : remaining;
  const hiddenSelected = draft.some((slug) => !isManagedCharacter(bySlug.get(slug)));

  return <main className="admin-main roster-page">
    <button type="button" className="admin-link roster-page__back" onClick={cancel}>← {settingsOnly ? translate("Cài đặt") : translate("Về Dashboard")}</button>
    <div className="roster-page__heading">
      <div><h1>{translate("Đội hình Home & OBS")}</h1><p>{translate("Kéo thả để sắp xếp, hoặc dùng nút lên/xuống. Thay đổi áp dụng cho Dashboard và Overlay OBS.")}</p></div>
      <div className="roster-page__save-actions">
        {dirty && <button type="button" className="admin-secondary" disabled={saving} onClick={() => setDraft(data.selected)}>{translate("Hủy thay đổi")}</button>}
        <button type="button" className="primary" disabled={!dirty || saving} onClick={save}>{saving ? translate("Đang lưu…") : translate("Lưu thay đổi")}</button>
      </div>
    </div>

    <div className="roster-page__toolbar">
      <div className="roster-page__games" role="group" aria-label={translate("Chọn game")}>{GAMES.map((id) => <button key={id} type="button" aria-pressed={game === id} disabled={saving} onClick={() => switchGame(id)}>{id.toUpperCase()}</button>)}</div>
      <div className="roster-page__toolbar-actions">
        {!settingsOnly && auth.user.privateCapabilities?.control && <InactiveAccounts token={auth.token} />}
        <button type="button" className="admin-secondary roster-page__reload" disabled={loading || saving} onClick={() => { if (mayLeave()) { setLoading(true); setData(null); setError(""); setVersion((value) => value + 1); } }}>{translate("Tải lại")}</button>
      </div>
    </div>

    {error && <p className="admin-error roster-page__error" role="alert">{error}</p>}
    {hiddenSelected && !settingsOnly && <p className="roster-page__notice" role="note">{translate("Nhân vật 4★ đã chọn được ẩn khỏi danh sách và vẫn được giữ trong đội hình.")}</p>}
    {loading ? <div className="roster-page__state" role="status"><span className="roster-page__spinner" />{translate("Đang tải roster…")}</div> : data && <div className="roster-page__columns">
      <section className="roster-page__panel" aria-labelledby="roster-selected-heading">
        <header className="roster-page__panel-heading"><div><h2 id="roster-selected-heading">{translate("Đang chọn")}</h2><p>{translate("Đội hình dùng cho Dashboard và OBS.")}</p></div><span className="roster-page__count">{selected.length}</span></header>
        <div className="roster-page__list">
          {selected.length ? selected.map((item, index) => <RosterRow key={item.slug} {...{item,index,selected:true,selectedCount:selected.length,saving,dragged:draggedSlug===item.slug,onMove:move,onToggle:toggle}} onDragStart={() => setDraggedSlug(item.slug)} onDragEnd={() => setDraggedSlug("")} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); moveBefore(draggedSlug,item.slug); }} />) : <p className="roster-page__empty">{translate("Chưa chọn nhân vật nào.")}</p>}
        </div>
      </section>

      <section className="roster-page__panel roster-page__available" aria-labelledby="roster-available-heading">
        <header className="roster-page__panel-heading"><div><h2 id="roster-available-heading">{translate("Nhân vật khác")}</h2><p>{translate("Thêm nhân vật vào đội hình.")}</p></div><span className="roster-page__count">{remaining.length}</span></header>
        <label className="roster-page__search"><span className="sr-only">{translate("Tìm nhân vật")}</span><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={translate("Tìm nhân vật…")} /></label>
        <div className="roster-page__list">
          {filteredRemaining.length ? filteredRemaining.map((item) => <RosterRow key={item.slug} {...{item,index:0,selected:false,saving,onToggle:toggle}} />) : <p className="roster-page__empty">{normalizedQuery ? translate("Không có nhân vật phù hợp.") : translate("Không còn nhân vật nào để thêm.")}</p>}
        </div>
      </section>
    </div>}
  </main>;
}
