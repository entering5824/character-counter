import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { request } from "../../shared/management/api.js";
import CachedImage from "../../shared/components/CachedImage.jsx";
import useModalDialog from "../../shared/components/useModalDialog.js";
import { SETTINGS_GROUPS, settingsGroup, groupSelection, addToGroup, reorderSettings, equipmentChanges, weaponSlug, canSelect } from "./settings-draft.js";
import AssetLibraryPicker from "./AssetLibraryPicker.jsx";
import "./SettingsWorkspace.css";

const GAMES = ["gi", "hsr", "zzz", "ww"];
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

function useSettingsDialog(onClose) {
  const panel = useModalDialog(true, onClose);
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);
  return panel;
}

function Prompt({ title, children, onClose }) {
  const panel = useSettingsDialog(onClose);
  return <div className="settings-scrim"><section ref={panel} className="settings-prompt" role="dialog" aria-modal="true" aria-label={title}><h2>{title}</h2>{children}</section></div>;
}

function WeaponDrawer({ item, weapon, characters, assets, assetError, readOnly, newPaths, busy, onChange, onUpload, onRetry, onClose }) {
  const panel = useSettingsDialog(() => { if (!busy) onClose(); });
  const [query, setQuery] = useState("");
  const [customSlug, setCustomSlug] = useState(Boolean(weapon?.slug));
  const templates = characters.filter((entry) => entry.signatureWeapon && `${entry.signatureWeapon.name} ${entry.name}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  function changeName(name) { onChange({ ...(weapon || {}), name, slug: customSlug ? weapon?.slug || "" : weaponSlug(`${item.slug}-${name}`), imagePath: weapon?.imagePath || "" }); }
  const image = assets.find((asset) => asset.storagePath === weapon?.imagePath)?.url || (weapon?.imagePath === item.signatureWeapon?.imagePath ? item.equipment?.image : "");
  return <div className="settings-scrim settings-scrim--drawer"><aside ref={panel} className="settings-drawer" role="dialog" aria-modal="true" aria-label={`Trang bị của ${item.name}`}><header><div><p className="settings-eyebrow">TRANG BỊ RIÊNG</p><h2>{item.name}</h2></div><button disabled={busy} onClick={onClose} aria-label="Đóng trang bị">×</button></header><p>Chỉnh sửa chỉ ảnh hưởng nhân vật này. Thay đổi được áp dụng khi bấm Lưu thay đổi.</p><fieldset disabled={busy}><button className="admin-secondary" onClick={() => { setCustomSlug(false); onChange(null); }}>Không có trang bị</button><div className="settings-weapon-preview"><CachedImage src={image} fallbackLabel={weapon?.name || "Trang bị"} alt="Ảnh trang bị xem trước" /><strong>{weapon?.name || "Chưa gán trang bị"}</strong></div><label>Tên trang bị<input maxLength={160} value={weapon?.name || ""} onChange={(event) => changeName(event.target.value)} /></label><label>Mã trang bị<input maxLength={160} value={weapon?.slug || ""} onChange={(event) => { setCustomSlug(true); onChange({ ...(weapon || {}), name: weapon?.name || "", imagePath: weapon?.imagePath || "", slug: event.target.value }); }} /><small>Tự tạo theo nhân vật và tên; mã phải riêng trong game.</small></label><AssetLibraryPicker assets={assets} kind="weapon" value={weapon?.imagePath || ""} disabled={busy} label="Ảnh trang bị" newPaths={newPaths} onChange={(imagePath) => onChange({ ...(weapon || {}), name: weapon?.name || "", slug: weapon?.slug || "", imagePath })} />{readOnly && <p className="asset-picker-note">Thư viện đang chỉ hiện ảnh đã gán. Tải ảnh mới tạm thời chưa khả dụng.</p>}<label>Tải ảnh mới<input disabled={readOnly} type="file" accept={IMAGE_TYPES.join(",")} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onUpload(file); }} /><small>PNG, JPEG, WebP, GIF hoặc AVIF · tối đa 1 MB. Trang bị mới cần tên và ảnh.</small></label></fieldset>{assetError && <p className="admin-error" role="alert">{assetError} <button disabled={busy} onClick={onRetry}>Thử tải thư viện</button></p>}<hr /><h3>Chọn mẫu cùng game</h3><label>Tìm trang bị<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên trang bị hoặc nhân vật…" /></label><div className="settings-templates">{templates.map((entry) => <button className="settings-template" key={entry.slug} disabled={busy} onClick={() => { setCustomSlug(false); onChange({ ...entry.signatureWeapon, slug: weaponSlug(`${item.slug}-${entry.signatureWeapon.name}`) }); }}><CachedImage src={entry.equipment?.image} alt="" fallbackLabel={entry.signatureWeapon.name} /><span><strong>{entry.signatureWeapon.name}</strong><small>Mẫu từ {entry.name}</small></span></button>)}{!templates.length && <p>Không có mẫu phù hợp. Bạn có thể nhập tên và tải ảnh để tạo mới.</p>}</div><button className="primary" disabled={busy} onClick={onClose}>Xong, tiếp tục chỉnh đội hình</button></aside></div>;
}

export default function SettingsWorkspace({ auth, game, onGameChange, navigationRef }) {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState([]);
  const [weapons, setWeapons] = useState({});
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [uploads, setUploads] = useState([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [dragged, setDragged] = useState("");
  const [drawer, setDrawer] = useState("");
  const [assets, setAssets] = useState([]);
  const [assetError, setAssetError] = useState("");
  const [libraryReadOnly, setLibraryReadOnly] = useState(false);
  const [leaveAction, setLeaveAction] = useState(null);
  const [emptyAction, setEmptyAction] = useState(null);
  const actionLock = useRef(false);
  const busy = saving || uploading || cleaning;
  const bySlug = useMemo(() => new Map((data?.characters || []).map((item) => [item.slug, item])), [data]);
  const changes = useMemo(() => equipmentChanges(bySlug, weapons), [bySlug, weapons]);
  const rosterDirty = Boolean(data && JSON.stringify(data.selected) !== JSON.stringify(selected));
  const dirty = rosterDirty || Object.keys(changes).length > 0;
  const userDirty = Boolean(data && JSON.stringify(groupSelection(data.selected, bySlug)) !== JSON.stringify(selected)) || Object.keys(changes).length > 0;
  const pending = userDirty || uploads.length > 0;
  const rosterChangeCount = data ? selected.filter((slug) => !data.selected.includes(slug)).length + data.selected.filter((slug) => !selected.includes(slug)).length + (rosterDirty && selected.length === data.selected.length && selected.every((slug) => data.selected.includes(slug)) ? 1 : 0) : 0;
  const fourStars = (data?.characters || []).filter((item) => !canSelect(item) && data.selected.includes(item.slug));
  const candidateQuery = query.trim().toLocaleLowerCase();
  const candidates = (data?.characters || []).filter((item) => canSelect(item) && item.active && !selected.includes(item.slug) && (filter === "all" || settingsGroup(item) === filter) && `${item.name} ${item.slug} ${(item.aliases || []).join(" ")}`.toLocaleLowerCase().includes(candidateQuery));

  useEffect(() => {
    const controller = new AbortController();
    request(`/api/settings/roster?game=${game}`, { token: auth.token, signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) { setData(result); setSelected(groupSelection(result.selected, new Map(result.characters.map((item) => [item.slug, item])))); setWeapons({}); }
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 403 ? "Tài khoản không có quyền chỉnh đội hình." : "Không tải được đội hình. Hãy thử lại."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game, version]);

  useEffect(() => {
    function warn(event) { if (pending || busy) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending, busy]);

  useImperativeHandle(navigationRef, () => ({
    pending, busy,
    leave(action) { if (busy || actionLock.current) return; if (pending) setLeaveAction(() => action); else action(); },
  }));

  async function loadAssets() {
    setAssetError("");
    try { const result = await request(`/api/settings/assets?game=${game}`, { token: auth.token }); setAssets(result.assets || []); setLibraryReadOnly(Boolean(result.readOnly)); return result.assets || []; }
    catch { setAssetError("Không tải được thư viện ảnh."); return null; }
  }
  function openDrawer(slug) { if (busy) return; setDrawer(slug); void loadAssets(); }
  function setWeapon(slug, value) { setNotice(""); setWeapons((current) => ({ ...current, [slug]: value })); }
  async function upload(file) {
    if (actionLock.current) return;
    if (!file.size || file.size > 1048576 || !IMAGE_TYPES.includes(file.type)) { setAssetError("Chọn ảnh đúng định dạng, không quá 1 MB."); return; }
    actionLock.current = true; setUploading(true); setAssetError("");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      const result = await request(`/api/settings/assets/upload?game=${game}`, { token: auth.token, method: "POST", body: { kind: "weapon", name: file.name, type: file.type, data: btoa(binary) } });
      setUploads((current) => [...current, { storagePath: result.storagePath, cleanupToken: result.cleanupToken }]);
      setWeapons((current) => ({ ...current, [drawer]: { ...(Object.hasOwn(current, drawer) ? current[drawer] : bySlug.get(drawer).signatureWeapon) || { name: "", slug: "" }, imagePath: result.storagePath } }));
      await loadAssets();
    } catch { setAssetError("Không xác nhận được việc tải ảnh. Hãy kiểm tra thư viện trước khi thử lại."); }
    finally { setUploading(false); actionLock.current = false; }
  }

  async function cleanup(paths, used = new Set()) {
    const failures = [];
    setCleaning(true);
    await Promise.all(paths.filter((receipt) => !used.has(receipt.storagePath)).map(async (receipt) => {
      try { await request(`/api/settings/assets?game=${game}`, { token: auth.token, method: "DELETE", body: receipt }); }
      catch (failure) { if (![404, 409].includes(failure.status)) failures.push(receipt); }
    }));
    setUploads(failures); setCleaning(false);
    if (failures.length) setError("Chưa dọn được ảnh mới không sử dụng. Bấm Thử dọn ảnh trước khi rời trang.");
    return failures.length === 0;
  }

  async function discard(action) {
    if (actionLock.current) return;
    actionLock.current = true;
    try {
      if (!await cleanup(uploads)) { setLeaveAction(null); return; }
      setSelected(groupSelection(data?.selected || [], bySlug)); setWeapons({}); setError(""); setNotice("Đã hủy thay đổi."); setDrawer(""); setLeaveAction(null);
      action?.();
    } finally { actionLock.current = false; }
  }

  async function save(action) {
    if (!data || actionLock.current) return;
    for (const [slug, weapon] of Object.entries(changes)) {
      if (weapon && (!weapon.name?.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(weapon.slug || "") || !weapon.imagePath)) { setError(`${bySlug.get(slug).name}: trang bị cần tên, mã hợp lệ và ảnh.`); setLeaveAction(null); openDrawer(slug); return; }
    }
    actionLock.current = true; setSaving(true); setError(""); setNotice("");
    let saved = false;
    try {
      const result = dirty ? await request(`/api/settings/roster/${game}`, { token: auth.token, method: "PATCH", body: { selected, equipmentChanges: changes, expectedRevision: data.revision } }) : data;
      saved = true;
      setData(result); setSelected(result.selected); setWeapons({}); setDrawer("");
      const used = new Set(result.characters.map((item) => item.signatureWeapon?.imagePath).filter(Boolean));
      const cleaned = await cleanup(uploads, used);
      setNotice("Đã lưu đội hình và trang bị."); setLeaveAction(null);
      if (cleaned) action?.();
    } catch (failure) {
      setError(saved ? "Đã lưu nhưng chưa dọn xong ảnh. Hãy thử dọn ảnh trước khi rời trang." : failure.status === 409 ? "Dữ liệu đã thay đổi hoặc mã trang bị bị trùng. Kiểm tra mã hoặc tải lại; bản nháp vẫn được giữ." : "Không lưu được. Đội hình và trang bị chưa được áp dụng; bản nháp vẫn được giữ.");
      setLeaveAction(null);
    } finally { setSaving(false); actionLock.current = false; }
  }
  function requestSave(action) { if (!selected.length && dirty) setEmptyAction(() => () => save(action)); else void save(action); }
  function retry() { setLoading(true); setData(null); setError(""); setNotice(""); setWeapons({}); setVersion((current) => current + 1); }
  function reload() { if (pending) setLeaveAction(() => retry); else retry(); }
  function toggle(slug) { setNotice(""); setSelected((current) => current.includes(slug) ? current.filter((value) => value !== slug) : addToGroup(current, slug, bySlug)); }
  function card(item, inRoster, index) {
    const weapon = Object.hasOwn(weapons, item.slug) ? weapons[item.slug] : item.signatureWeapon;
    const image = assets.find((asset) => asset.storagePath === weapon?.imagePath)?.url || (weapon?.imagePath === item.signatureWeapon?.imagePath ? item.equipment?.image : "");
    return <article key={item.slug} data-character={item.slug} className={`settings-character${dragged === item.slug ? " is-dragged" : ""}`} draggable={inRoster && !busy} onDragStart={(event) => { event.dataTransfer.setData("text/plain", item.slug); event.dataTransfer.effectAllowed = "move"; setDragged(item.slug); }} onDragEnd={() => setDragged("")} onDragOver={(event) => { if (inRoster && !busy && settingsGroup(item) === settingsGroup(bySlug.get(dragged))) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (inRoster && !busy) setSelected((current) => reorderSettings(current, dragged, item.slug, bySlug)); setDragged(""); }}>
      <div className="settings-character-main">{inRoster && <span className="settings-drag" title="Kéo để sắp xếp trong nhóm">⠿<small>{index + 1}</small></span>}<CachedImage src={item.image} alt="" fallbackLabel={item.name} /><div><strong>{item.name}</strong><small>{SETTINGS_GROUPS.find(([key]) => key === settingsGroup(item))[1]}{item.active ? "" : " · Đang ẩn"}</small></div><button className="admin-secondary" disabled={busy} onClick={() => toggle(item.slug)} aria-label={`${inRoster ? "Bỏ" : "Thêm"} ${item.name}`}>{inRoster ? "Bỏ" : "+ Thêm"}</button></div>
      <button className="settings-weapon" disabled={busy} onClick={() => openDrawer(item.slug)} aria-label={`Trang bị của ${item.name}`}><CachedImage src={image} alt="" fallbackLabel={weapon?.name || "Trang bị"} /><span><strong>{weapon?.name || "Không có trang bị"}</strong><small>{Object.hasOwn(changes, item.slug) ? "Có thay đổi · " : ""}Chọn hoặc chỉnh sửa →</small></span></button>
    </article>;
  }

  return <section className="settings-workspace" aria-busy={busy}>
    <div className="admin-page-title"><div><p className="settings-eyebrow">CÀI ĐẶT · {game.toUpperCase()}</p><h1>Đội hình Home &amp; OBS</h1><p>Đội hình dùng chung. Kéo thả trong từng nhóm; bấm Lưu để áp dụng đội hình và trang bị.</p></div></div>
    <div className="settings-toolbar"><div className="admin-games" role="group" aria-label="Chọn game">{GAMES.map((id) => <button key={id} disabled={busy} aria-pressed={id === game} onClick={() => { if (id !== game) navigationRef.current.leave(() => onGameChange(id)); }}>{id.toUpperCase()}</button>)}</div><button className="admin-secondary" disabled={busy} onClick={reload}>Tải lại dữ liệu</button></div>
    {fourStars.length > 0 && <p className="settings-warning">Sẽ loại khi lưu vì là nhân vật 4★: {fourStars.map((item) => item.name).join(", ")}. Chưa có thay đổi nào được áp dụng.</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}{notice && <p className="settings-notice" role="status">{notice}</p>}
    {loading ? <p role="status">Đang tải đội hình…</p> : !data ? <button className="admin-secondary" onClick={retry}>Thử lại</button> : <div className="settings-columns"><section className="settings-column"><div className="settings-column-heading"><h2>Đang chọn</h2><span>{selected.length} nhân vật</span></div><p className="settings-hint">Kéo thả để đổi thứ tự trong nhóm.</p>{SETTINGS_GROUPS.map(([group, label]) => <section className="settings-roster-group" key={group} aria-label={`Đội hình ${label}`}><h3>{label}<span>{selected.filter((slug) => settingsGroup(bySlug.get(slug)) === group).length}</span></h3>{selected.filter((slug) => settingsGroup(bySlug.get(slug)) === group).map((slug, index) => card(bySlug.get(slug), true, index))}{!selected.some((slug) => settingsGroup(bySlug.get(slug)) === group) && <p className="settings-empty">Chưa chọn nhân vật trong nhóm.</p>}</section>)}</section><section className="settings-column"><div className="settings-column-heading"><h2>Thêm nhân vật</h2><span>{candidates.length} kết quả</span></div><div className="settings-filters"><label>Tìm nhân vật<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tên hoặc mã nhân vật…" /></label><label>Nhóm<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Tất cả nhóm</option>{SETTINGS_GROUPS.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></label></div>{candidates.map((item) => card(item, false))}{!candidates.length && <p className="settings-empty">Không có nhân vật phù hợp.</p>}</section></div>}
    <footer className="settings-savebar"><div><strong>{busy ? uploading ? "Đang tải ảnh…" : cleaning ? "Đang dọn ảnh…" : "Đang lưu…" : loading ? "Đang tải đội hình…" : !data ? "Chưa tải được đội hình" : dirty ? "Có thay đổi chưa lưu" : "Đội hình đã lưu"}</strong><small>{rosterDirty ? `Đội hình: ${rosterChangeCount} thay đổi. ` : ""}{Object.keys(changes).length} hồ sơ đổi trang bị{Object.keys(changes).length ? `: ${Object.keys(changes).map((slug) => bySlug.get(slug)?.name).join(", ")}` : ""}</small></div>{uploads.length > 0 && !dirty && <button disabled={busy} onClick={() => void cleanup(uploads, new Set((data?.characters || []).map((item) => item.signatureWeapon?.imagePath)))}>Thử dọn ảnh</button>}<button className="admin-secondary" disabled={!pending || busy || !data} onClick={() => setLeaveAction(() => () => {})}>Hủy thay đổi</button><button className="primary" disabled={!dirty || busy || !data || loading} onClick={() => requestSave()}>Lưu thay đổi</button></footer>
    {drawer && bySlug.has(drawer) && <WeaponDrawer key={drawer} item={bySlug.get(drawer)} weapon={Object.hasOwn(weapons, drawer) ? weapons[drawer] : bySlug.get(drawer).signatureWeapon} characters={data.characters} assets={assets} assetError={assetError} readOnly={libraryReadOnly} newPaths={uploads.map((entry) => entry.storagePath)} busy={busy} onChange={(weapon) => setWeapon(drawer, weapon)} onUpload={upload} onRetry={loadAssets} onClose={() => setDrawer("")} />}
    {leaveAction && !emptyAction && <Prompt title="Có thay đổi chưa lưu" onClose={() => { if (!busy) setLeaveAction(null); }}><p>Lưu đội hình và trang bị trước khi tiếp tục, hoặc hủy các thay đổi đang sửa.</p><div className="settings-prompt-actions"><button disabled={busy} onClick={() => setLeaveAction(null)}>Tiếp tục sửa</button><button className="admin-secondary" disabled={busy} onClick={() => void discard(leaveAction)}>Hủy thay đổi rồi chuyển</button><button className="primary" disabled={busy} onClick={() => requestSave(leaveAction)}>Lưu rồi chuyển</button></div></Prompt>}
    {emptyAction && <Prompt title="Lưu đội hình trống?" onClose={() => setEmptyAction(null)}><p>Home và OBS sẽ không hiển thị nhân vật nào trong game này.</p><div className="settings-prompt-actions"><button onClick={() => setEmptyAction(null)}>Tiếp tục sửa</button><button className="primary" onClick={() => { const action = emptyAction; setEmptyAction(null); void action(); }}>Xác nhận lưu đội hình trống</button></div></Prompt>}
  </section>;
}
