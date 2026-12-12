import { useEffect, useMemo, useState } from "react";
import { ApiError, request } from "../../shared/management/api.js";
import { groupOf, isManagedCharacter, reorderGroup } from "./roster-order.js";
import AdminPortrait from "./AdminPortrait.jsx";

const groups = [
  { id: "limited", label: "Limited" },
  { id: "standard", label: "Standard" },
  { id: "other", label: "Nhóm khác" },
];

function Portrait({ item }) { return <AdminPortrait item={item} compact />; }

export default function RosterPanel({ game, token, version, disabled, onState, onSaved }) {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [dragged, setDragged] = useState(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const dirty = Boolean(data && JSON.stringify(draft) !== JSON.stringify(data.selected));
  useEffect(() => { onState({ dirty, saving }); return () => onState({ dirty: false, saving: false }); }, [dirty, saving, onState]);
  useEffect(() => {
    const controller = new AbortController();
    request(`/api/admin/roster?game=${encodeURIComponent(game)}`, { token, signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) { setData(result); setDraft(result.selected); setError(""); } })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 403 ? "Tài khoản không có quyền quản lý đội hình." : "Không tải được đội hình. Hãy thử tải lại."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [game, token, version, reloadVersion]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const bySlug = useMemo(() => new Map((data?.characters || []).map((item) => [item.slug, item])), [data]);
  const available = (data?.characters || []).filter((item) => isManagedCharacter(item) && !draft.includes(item.slug) && `${item.name} ${item.slug} ${(item.aliases || []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  function toggle(slug) { setNotice(""); setDraft((current) => current.includes(slug) ? current.filter((value) => value !== slug) : [...current, slug]); }
  function move(group, source, target) { setNotice(""); setDraft((current) => reorderGroup(current, bySlug, group, source, target)); }
  function reload() {
    if (dirty && !window.confirm("Bỏ thay đổi đội hình chưa lưu và tải lại?")) return;
    setLoading(true); setError(""); setNotice(""); setReloadVersion((value) => value + 1);
  }
  async function save() {
    if (!dirty || saving || disabled) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const result = await request(`/api/admin/roster-assets/selection/${encodeURIComponent(game)}`, { token, method: "PATCH", body: { selected: draft, expectedRevision: data.revision } });
      setData((current) => ({ ...current, ...result })); setDraft(result.selected); setNotice("Đã lưu đội hình cho Dashboard và OBS."); onSaved();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? "Đội hình đã thay đổi hoặc có nhân vật không còn khả dụng. Tải lại để kiểm tra trước khi lưu; thay đổi hiện tại vẫn được giữ." : "Không lưu được đội hình. Thay đổi vẫn được giữ để thử lại.");
    } finally { setSaving(false); }
  }
  return <section className="roster-panel" aria-label="Đội hình Dashboard và OBS">
    <div className="roster-panel__heading"><div><h2>Nhân vật trên Dashboard &amp; OBS</h2><p>Chọn nhân vật và sắp xếp thứ tự cho {game.toUpperCase()}. Hai nơi dùng chung đội hình này.</p></div><div className="roster-panel__actions"><button type="button" className="admin-secondary" onClick={reload} disabled={saving || disabled}>Tải lại đội hình</button><button type="button" className="admin-secondary" onClick={() => { setDraft(data.selected); setError(""); setNotice(""); }} disabled={!dirty || saving || disabled}>Hoàn tác</button><button type="button" className="primary" onClick={save} disabled={!dirty || saving || disabled}>{saving ? "Đang lưu…" : "Lưu đội hình"}</button></div></div>
    {loading ? <p role="status">Đang tải đội hình…</p> : error && !data ? <p role="alert" className="admin-error">{error}</p> : data && <>
      {draft.some((slug) => !isManagedCharacter(bySlug.get(slug))) && <p className="roster-panel__dirty">Nhân vật 4★ đã chọn được ẩn khỏi danh sách và vẫn được giữ trong đội hình.</p>}<div className="roster-panel__groups">{groups.map((group) => {
        const members = draft.filter((slug) => isManagedCharacter(bySlug.get(slug)) && groupOf(bySlug.get(slug)) === group.id);
        if (group.id === "other" && !members.length) return null;
        return <section className="roster-panel__group" key={group.id} aria-label={`Đội hình ${group.label}`}><h3>{group.label} <span>{members.length}</span></h3>{members.length ? <div className="roster-panel__list">{members.map((slug, index) => {
          const item = bySlug.get(slug); return <div className="roster-panel__item" key={slug} draggable={!saving && !disabled} onDragStart={() => setDragged({ slug, group: group.id })} onDragEnd={() => setDragged(null)} onDragOver={(event) => { if (dragged?.group === group.id) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (dragged?.group === group.id) move(group.id, dragged.slug, slug); setDragged(null); }}>
            <span className="roster-panel__position" aria-label={`Vị trí ${index + 1}`}>{index + 1}</span><Portrait key={`${slug}:${item?.image || ""}`} item={item} /><span className="roster-panel__name"><strong title={item?.name || slug}>{item?.name || slug}</strong>{!item ? <small>Không tìm thấy hồ sơ</small> : item.active === false ? <small>Đang ẩn</small> : null}</span><div className="roster-panel__item-actions"><button type="button" disabled={saving || disabled || index === 0} onClick={() => move(group.id, slug, members[index - 1])} aria-label={`Đưa ${item?.name || slug} lên`}>↑</button><button type="button" disabled={saving || disabled || index === members.length - 1} onClick={() => move(group.id, slug, members[index + 1])} aria-label={`Đưa ${item?.name || slug} xuống`}>↓</button><button type="button" disabled={saving || disabled} onClick={() => toggle(slug)} aria-label={`Bỏ ${item?.name || slug} khỏi đội hình`}>×</button></div>
          </div>;
        })}</div> : <p className="roster-panel__empty">Chưa chọn nhân vật.</p>}</section>;
      })}</div>
      <details className="roster-panel__add"><summary>Thêm nhân vật vào đội hình</summary><label>Tìm theo tên hoặc mã<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm nhân vật…" /></label><div className="roster-panel__available">{available.length ? available.map((item) => <button className="roster-panel__candidate" type="button" key={item.id} disabled={saving || disabled || item.active === false} onClick={() => toggle(item.slug)}><Portrait key={`${item.slug}:${item.image || ""}`} item={item} /><span><strong title={item.name}>{item.name}</strong><small>{item.active === false ? "Đang ẩn" : item.pool === "standard" ? "Standard" : item.pool === "limited" ? "Limited" : item.pool || "Chưa xác định"}</small></span><span aria-hidden="true">+</span></button>) : <p>Không có nhân vật phù hợp.</p>}</div></details>
      {error && <p role="alert" className="admin-error">{error}</p>}{notice && <p role="status" className="roster-panel__notice">{notice}</p>}{dirty && <p className="roster-panel__dirty" role="status">Có thay đổi đội hình chưa lưu.</p>}
    </>}
  </section>;
}
