import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, request } from "../api.js";
import { loadCatalog, saveCharacter } from "./catalog-api.js";
import Roster from "./Roster.jsx";
import RosterPanel from "./RosterPanel.jsx";
import { isManagedCharacter } from "./roster-order.js";
import Management from "./Management.jsx";
import ImportCharacters from "./ImportCharacters.jsx";
import BulkActions from "./BulkActions.jsx";
import CatalogOrderControls from "./CatalogOrderControls.jsx";
import { AppearanceProvider, useAppearance } from "./AppearanceContext.jsx";
import AdminPortrait from "./AdminPortrait.jsx";

const TOKEN_KEY = "authUser";
const LEGACY_TOKEN_KEY = "rebuild:auth-token";
const GAMES = ["gi", "hsr", "zzz", "ww"];
const ADMIN_VIEWS = new Set(["catalog", "settings", "settingsRoster", "roster", "management", "import"]);

function writeAdminRoute({ view = "catalog", game = "gi", characterId = "", section = "" }, replace = false) {
  const params = new URLSearchParams({ game, view });
  if (characterId) params.set("character", characterId);
  if (section) params.set("section", section);
  const url = `${window.location.pathname}?${params}`;
  window.history[replace ? "replaceState" : "pushState"]({}, "", url);
}

function readAdminRoute() {
  const params = new URLSearchParams(window.location.search);
  const requestedView = params.get("view");
  return {
    view: ADMIN_VIEWS.has(requestedView) ? requestedView : "catalog",
    game: GAMES.includes(params.get("game")) ? params.get("game") : "gi",
    characterId: params.get("character") || "",
    section: ["analytics", "operations", "accounts"].includes(params.get("section")) ? params.get("section") : "",
  };
}

function saveSession(result) {
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ ...result.user, token: result.token }));
  localStorage.setItem(LEGACY_TOKEN_KEY, result.token);
}

function readSessionToken() {
  try {
    const current = JSON.parse(localStorage.getItem(TOKEN_KEY) || "null");
    if (typeof current?.token === "string" && current.token) return current.token;
  } catch { /* Read the legacy standalone token below. */ }
  return localStorage.getItem(LEGACY_TOKEN_KEY);
}

function Login({ onLogin }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await api.login(name.trim(), password);
      saveSession(result);
      onLogin(result);
    } catch { setError("Không thể đăng nhập. Kiểm tra tài khoản hoặc kết nối."); }
    finally { setBusy(false); }
  }
  return <main className="login-page"><form className="login-panel" onSubmit={submit}><h1>Quản lý nhân vật</h1><p>Đăng nhập để quản lý danh mục.</p><label>Tên tài khoản<input required autoComplete="username" value={name} onChange={(e) => setName(e.target.value)} /></label><label>Mật khẩu<input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>{error && <p role="alert" className="error">{error}</p>}<button className="primary" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button></form></main>;
}

function PasswordSettings({ auth, onChanged }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setMessage(""); setError("");
    if (newPassword !== confirmation) { setError("Mật khẩu xác nhận chưa khớp."); return; }
    setBusy(true);
    try { const result = await api.changePassword(auth.token, currentPassword, newPassword); onChanged(result); setCurrentPassword(""); setNewPassword(""); setConfirmation(""); setMessage("Đã đổi mật khẩu. Các phiên cũ đã bị thu hồi."); }
    catch (failure) { setError(failure instanceof ApiError && failure.status === 401 ? "Mật khẩu hiện tại không chính xác." : "Không đổi được mật khẩu. Hãy kiểm tra lại và thử lại."); }
    finally { setBusy(false); }
  }
  return <form className="settings-card" onSubmit={submit}><h3>Đổi mật khẩu</h3><label>Mật khẩu hiện tại<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>Mật khẩu mới<input required minLength={8} maxLength={500} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><label>Nhập lại mật khẩu mới<input required minLength={8} maxLength={500} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>{error && <p className="admin-error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}<button className="primary" disabled={busy}>{busy ? "Đang lưu…" : "Đổi mật khẩu"}</button></form>;
}

const formFor = (item) => ({ name: item?.name || "", slug: item?.slug || "", pool: item?.pool || "limited", rarity: item?.rarity ?? "", order: item?.order ?? 0, active: item?.active ?? true, aliases: (item?.aliases || []).join("\n"), weaponSlug: item?.signatureWeapon?.slug || "", weaponName: item?.signatureWeapon?.name || "", imagePath: item?.imagePath || "", weaponImagePath: item?.signatureWeapon?.imagePath || "", rosterSelected: item?.rosterSelected === true, rosterOrder: item?.rosterOrder ?? "" });

const CharacterPortrait = AdminPortrait;

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

function useFilePreview(file) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!file) return undefined;
    const reader = new FileReader();
    reader.onload = () => setPreview({ file, url: reader.result });
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);
  return file && preview?.file === file ? preview.url : "";
}

function PreviewImage({ src, alt, emptyText }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? <img src={src} alt={alt} onError={() => setFailed(true)} /> : <div className="character-preview__empty">{src && failed ? "Không tải được ảnh" : emptyText}</div>;
}

async function uploadCharacterImage(token, game, kind, file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  const result = await request(`/api/admin/roster-assets/upload?game=${encodeURIComponent(game)}`, { token, method: "POST", body: { kind, name: file.name, type: file.type, data: btoa(binary) } });
  if (typeof result.storagePath !== "string" || !result.storagePath) throw new Error("invalid upload response");
  return result.storagePath;
}

function Editor({ item, game, token, onClose, onSaved, onOpenRoster, onEditorState }) {
  const [savedItem, setSavedItem] = useState(item);
  const [form, setForm] = useState(() => formFor(item));
  const [aliasDraft, setAliasDraft] = useState("");
  const [assets, setAssets] = useState([]);
  const [assetError, setAssetError] = useState("");
  const [fileKeys, setFileKeys] = useState({ character: 0, weapon: 0 });
  const [initial] = useState(() => JSON.stringify(formFor(item)));
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState({ character: null, weapon: null });
  const [uploaded, setUploaded] = useState({ character: null, weapon: null });
  const [error, setError] = useState("");
  const dirty = JSON.stringify(form) !== initial || Boolean(files.character || files.weapon || aliasDraft.trim());
  const characterFilePreview = useFilePreview(files.character);
  const weaponFilePreview = useFilePreview(files.weapon);
  useEffect(() => { onEditorState({ dirty, saving }); return () => onEditorState({ dirty: false, saving: false }); }, [dirty, saving, onEditorState]);
  useEffect(() => {
    const controller = new AbortController();
    request(`/api/admin/assets?game=${encodeURIComponent(game)}`, { token, signal: controller.signal })
      .then((data) => setAssets(data.assets || []))
      .catch((failure) => { if (failure.name !== "AbortError") setAssetError("Không tải được thư viện ảnh. Bạn vẫn có thể upload ảnh mới."); });
    return () => controller.abort();
  }, [game, token]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function close() { if (!saving && (!dirty || window.confirm("Bỏ các thay đổi chưa lưu?"))) onClose(); }
  function change(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  function setFile(kind, file) { setFiles((current) => ({ ...current, [kind]: file })); setUploaded((current) => ({ ...current, [kind]: null })); }
  function chooseAsset(kind, path) {
    setFile(kind, null);
    setFileKeys((current) => ({ ...current, [kind]: current[kind] + 1 }));
    change(kind === "character" ? "imagePath" : "weaponImagePath", path);
  }
  const aliasList = form.aliases.split("\n").filter(Boolean);
  function addAlias() {
    const value = aliasDraft.trim();
    if (value && !aliasList.includes(value)) change("aliases", [...aliasList, value].join("\n"));
    setAliasDraft("");
  }
  async function submit(event) {
    event.preventDefault(); if (!dirty || saving) return; setError("");
    if (Boolean(form.weaponSlug.trim()) !== Boolean(form.weaponName.trim())) { setError("Nhập cả mã và tên trang bị, hoặc để trống cả hai."); return; }
    if (form.rosterSelected && !form.active && !savedItem?.rosterSelected) { setError("Chỉ có thể thêm nhân vật đang hoạt động vào roster."); return; }
    if (form.rosterSelected && form.rosterOrder !== "" && (!Number.isSafeInteger(Number(form.rosterOrder)) || Number(form.rosterOrder) < 0)) { setError("Thứ tự roster phải là số nguyên từ 0 trở lên."); return; }
    if (files.weapon && !form.weaponSlug.trim()) { setError("Nhập mã và tên trang bị để gán ảnh trang bị."); return; }
    if (Object.values(files).some((file) => file && (!file.size || file.size > 1048576 || !IMAGE_TYPES.includes(file.type)))) { setError("Chọn ảnh PNG, JPEG, WebP, GIF hoặc AVIF không quá 1 MB."); return; }
    setSaving(true);
    let imagePath = form.imagePath.trim();
    let weaponImagePath = form.weaponImagePath.trim();
    try {
      for (const kind of ["character", "weapon"]) {
        const file = files[kind];
        if (!file) continue;
        const path = uploaded[kind]?.file === file ? uploaded[kind].path : await uploadCharacterImage(token, game, kind, file);
        setUploaded((current) => ({ ...current, [kind]: { file, path } }));
        if (kind === "character") imagePath = path; else weaponImagePath = path;
      }
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 503 ? "Chưa cấu hình Supabase Storage trên máy chủ." : "Không xác nhận được việc tải ảnh. Hãy kiểm tra thư viện ảnh trước khi thử lại.");
      setSaving(false); return;
    }
    const equipment = form.weaponSlug.trim() ? { slug: form.weaponSlug.trim(), name: form.weaponName.trim() } : null;
    const baseWeapon = savedItem?.signatureWeapon;
    const changedWeapon = (baseWeapon?.slug || "") !== form.weaponSlug.trim() || (baseWeapon?.name || "") !== form.weaponName.trim() || (baseWeapon?.imagePath || "") !== weaponImagePath;
    const payload = { game, name: form.name, pool: form.pool, rarity: form.rarity === "" ? null : Number(form.rarity), order: Number(form.order), active: form.active, aliases: [...new Set([...aliasList, aliasDraft.trim()].filter(Boolean))], ...(savedItem ? { expectedRevision: savedItem.revision } : { slug: form.slug }), imagePath: imagePath || null, ...(!savedItem || changedWeapon ? { signatureWeapon: equipment ? { ...equipment, imagePath: weaponImagePath || null } : null } : {}) };
    let characterSaved = false;
    try {
      const response = await saveCharacter(token, savedItem, payload);
      const nextItem = response.item || response;
      characterSaved = true;
      setSavedItem(nextItem);
      const rosterChanged = form.rosterSelected !== (nextItem.rosterSelected === true) || (form.rosterSelected && form.rosterOrder !== "" && Number(form.rosterOrder) !== nextItem.rosterOrder);
      if (rosterChanged) {
        const roster = await request(`/api/admin/roster?game=${encodeURIComponent(game)}`, { token });
        const selected = roster.selected.filter((slug) => slug !== nextItem.slug);
        if (form.rosterSelected) selected.splice(form.rosterOrder === "" ? selected.length : Math.min(Number(form.rosterOrder), selected.length), 0, nextItem.slug);
        await request(`/api/admin/roster-assets/selection/${encodeURIComponent(game)}`, { token, method: "PATCH", body: { selected, expectedRevision: roster.revision } });
      }
      onSaved();
    } catch (failure) {
      setError(characterSaved ? "Đã lưu hồ sơ nhưng chưa cập nhật được roster. Thử lưu lại hoặc mở Roster để kiểm tra." : failure instanceof ApiError && failure.status === 409 ? "Dữ liệu bị trùng hoặc đã thay đổi. Hãy tải lại danh sách trước khi thử lại." : "Không lưu được hồ sơ. Ảnh đã tải lên được giữ lại để bạn thử lưu lại.");
    }
    finally { setSaving(false); }
  }
  const selectedImage = (kind, path, fallback) => assets.find((asset) => asset.kind === kind && asset.storagePath === path)?.url || fallback || "";
  const savedCharacterPath = savedItem?.imagePath || "";
  const savedWeaponPath = savedItem?.signatureWeapon?.imagePath || "";
  const savedCharacterImage = selectedImage("character", savedCharacterPath, savedItem?.image);
  const savedWeaponImage = selectedImage("weapon", savedWeaponPath, savedItem?.equipment?.image);
  const characterPreview = files.character ? characterFilePreview : selectedImage("character", form.imagePath, form.imagePath === savedCharacterPath ? savedCharacterImage : "");
  const weaponPreview = files.weapon ? weaponFilePreview : selectedImage("weapon", form.weaponImagePath, form.weaponImagePath === savedWeaponPath ? savedWeaponImage : "");
  const imageFields = (kind, title, path, savedPath, savedImage) => {
    const changed = Boolean(files[kind]) || path !== savedPath;
    return <section className="editor-image-group">
      <div className="editor-image-heading"><h4>{title}</h4><span>{changed ? "Có thay đổi" : "Đang sử dụng"}</span></div>
      <div className="editor-current-image"><PreviewImage key={`${kind}:${savedImage}`} src={savedImage} alt={`${title} đang sử dụng`} emptyText="Chưa có ảnh" /><div><strong>Ảnh đang sử dụng</strong><small>{savedPath ? savedPath.split("/").pop() : "Chưa gán ảnh"}</small>{savedPath && !savedImage && <small>Không có liên kết xem trước.</small>}</div></div>
      <label>Chọn {title.toLowerCase()} thay thế<select disabled={saving} value={path} onChange={(event) => chooseAsset(kind, event.target.value)}><option value="">Chưa chọn ảnh</option>{path && !assets.some((asset) => asset.kind === kind && asset.storagePath === path) && <option value={path}>Ảnh hiện tại · {path.split("/").pop()}</option>}{assets.filter((asset) => asset.kind === kind && asset.ready).map((asset) => <option value={asset.storagePath} key={asset.storagePath}>{asset.storagePath.split("/").pop()}</option>)}</select></label>
      <label className="editor-upload-label">Upload {title.toLowerCase()}<input key={fileKeys[kind]} type="file" accept={IMAGE_TYPES.join(",")} disabled={saving} onChange={(event) => setFile(kind, event.target.files?.[0] || null)} /></label>
      <small>PNG, JPEG, WebP, GIF hoặc AVIF · tối đa 1 MB</small>
      <div className="editor-image-actions"><button type="button" className="admin-secondary" disabled={saving || (!path && !files[kind])} onClick={() => chooseAsset(kind, "")}>Gỡ ảnh</button>{changed && <button type="button" className="admin-secondary" disabled={saving} onClick={() => chooseAsset(kind, savedPath)}>Khôi phục ảnh đang dùng</button>}</div>
      {changed && <small>{!path && !files[kind] ? "Ảnh sẽ được gỡ khi lưu." : "Ảnh mới sẽ được gán khi lưu."}</small>}
    </section>;
  };
  const poolLabel = ({ limited: "Limited", standard: "Standard", event: "Sự kiện", unknown: "Chưa xác định" })[form.pool] || form.pool;
  return <section className="editor character-editor">
    <div className="editor-heading character-editor__heading"><div><button type="button" className="admin-link" onClick={close}>← Danh sách nhân vật</button><h2>{savedItem ? `Chỉnh sửa nhân vật — ${savedItem.name}` : "Thêm nhân vật"}</h2><p>Thông tin, hình ảnh và đội hình của nhân vật.</p></div><span className="character-editor__game">{game.toUpperCase()}</span></div>
    <form onSubmit={submit} onInvalid={(event) => { const input = event.target; setError(input.validity?.valueMissing ? "Vui lòng nhập tên nhân vật." : "Vui lòng kiểm tra giá trị trong biểu mẫu trước khi lưu."); }}>
      <div className="character-editor__layout"><div className="character-editor__main">
      <fieldset className="editor-fields"><legend>Thông tin cơ bản</legend>
        <label>Tên hiển thị<input required maxLength={120} value={form.name} onChange={(e) => change("name", e.target.value)} /></label>
        <label>Độ hiếm<select value={form.rarity} onChange={(e) => change("rarity", e.target.value)}><option value="">Chưa xác định</option>{Array.from({ length: 10 }, (_, i) => i + 1).map((number) => <option key={number} value={number}>{number}★</option>)}</select></label>
        <label>Mã nhân vật {savedItem && <span className="editor-locked">🔒 Chỉ đọc</span>}<input readOnly={Boolean(savedItem)} value={savedItem ? savedItem.slug : form.slug} placeholder="Tự tạo từ tên nếu để trống" onChange={(e) => change("slug", e.target.value)} /></label>
        <label>Game <span className="editor-locked">🔒 Chỉ đọc</span><input value={game.toUpperCase()} readOnly /></label>
        <label>Nhóm<select value={form.pool} onChange={(e) => change("pool", e.target.value)}><option value="limited">Limited</option><option value="standard">Standard</option><option value="event">Sự kiện</option><option value="unknown">Chưa xác định</option></select></label>
        <label>Thứ tự danh mục<input type="number" step="1" value={form.order} onChange={(e) => change("order", e.target.value)} /><small>Vị trí trong danh sách nhân vật, không ảnh hưởng roster.</small></label>
        <div className="editor-aliases"><label htmlFor="alias-input">Tên gọi khác</label><div className="editor-tags">{aliasList.map((alias) => <span key={alias}>{alias}<button type="button" aria-label={`Xóa tên ${alias}`} onClick={() => change("aliases", aliasList.filter((value) => value !== alias).join("\n"))}>×</button></span>)}</div><div className="editor-alias-input"><input id="alias-input" value={aliasDraft} onChange={(e) => setAliasDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAlias(); } }} placeholder="Nhập tên rồi nhấn Enter" /><button type="button" className="admin-secondary" onClick={addAlias}>Thêm</button></div></div>
        <label className="check-label"><input type="checkbox" role="switch" checked={form.active} onChange={(e) => change("active", e.target.checked)} /> Đang hoạt động</label>
      </fieldset>
      <fieldset className="editor-fields character-editor__images"><legend>Hình ảnh &amp; vũ khí</legend>
        {imageFields("character", "Ảnh nhân vật", form.imagePath, savedCharacterPath, savedCharacterImage)}
        <section className="editor-image-group"><h4>Vũ khí trấn</h4><label>Mã trang bị<input value={form.weaponSlug} onChange={(e) => change("weaponSlug", e.target.value)} /></label><label>Tên trang bị<input value={form.weaponName} onChange={(e) => change("weaponName", e.target.value)} /></label>{imageFields("weapon", "Ảnh trang bị", form.weaponImagePath, savedWeaponPath, savedWeaponImage)}</section>
      </fieldset>
      {assetError && <p role="status">{assetError}</p>}
      <fieldset className="editor-fields"><legend>Roster</legend><label className="check-label"><input type="checkbox" checked={form.rosterSelected} onChange={(e) => { const checked = e.target.checked; setForm((current) => ({ ...current, rosterSelected: checked, ...(!checked ? { rosterOrder: "" } : {}) })); }} /> Chọn vào roster</label><label>Thứ tự roster<input type="number" min="0" step="1" disabled={!form.rosterSelected} value={form.rosterOrder} onChange={(e) => change("rosterOrder", e.target.value)} /><small>Vị trí trong đội hình, bắt đầu từ 0. Bạn có thể kéo thả để sắp xếp tại trang Roster.</small></label><button type="button" className="admin-link character-editor__roster-link" onClick={() => { if (!saving && (!dirty || window.confirm("Bỏ các thay đổi chưa lưu để mở Roster?"))) onOpenRoster(); }}>Mở trang Roster →</button></fieldset>
      {savedItem && <details className="character-editor__system"><summary>Thông tin hệ thống</summary><dl><div><dt>ID</dt><dd>{savedItem.id}</dd></div><div><dt>Revision</dt><dd>{savedItem.revision}</dd></div><div><dt>Ngày tạo</dt><dd>{savedItem.createdAt ? new Date(savedItem.createdAt).toLocaleString("vi-VN") : "—"}</dd></div><div><dt>Cập nhật</dt><dd>{savedItem.updatedAt ? new Date(savedItem.updatedAt).toLocaleString("vi-VN") : "—"}</dd></div></dl></details>}
      </div>
      <aside className="character-preview" aria-label="Xem trước hồ sơ"><div className="character-preview__sticky"><div className="character-preview__heading"><div><h3>Xem trước hồ sơ</h3><p>Cập nhật theo thay đổi của bạn</p></div><span>{game.toUpperCase()}</span></div><div className="character-preview__portrait"><PreviewImage key={`character:${characterPreview}`} src={characterPreview} alt="Xem trước ảnh nhân vật" emptyText="Chưa có ảnh nhân vật" /></div><div className="character-preview__identity"><h4>{form.name || "Tên nhân vật"}</h4><p>{form.rarity ? `${form.rarity}★` : "Chưa đặt độ hiếm"} <span>·</span> {poolLabel} <span>·</span> {game.toUpperCase()}</p></div><div className="character-preview__weapon"><span>Vũ khí trấn</span><div className="character-preview__weapon-card"><div className="character-preview__weapon-image"><PreviewImage key={`weapon:${weaponPreview}`} src={weaponPreview} alt="Xem trước ảnh trang bị" emptyText="◇" /></div><div><strong>{form.weaponName || "Chưa có vũ khí"}</strong><small>{form.weaponSlug || "Chưa liên kết trang bị"}</small></div></div></div></div></aside>
      </div>
      <div className="character-editor__savebar"><div className="character-editor__save-status">{error && <p role="alert" className="admin-error">{error}</p>}<span role="status" className={dirty ? "is-dirty" : ""}>{dirty ? "● Có thay đổi chưa lưu" : "Đã đồng bộ"}</span></div><div className="editor-actions"><button type="button" className="admin-secondary" onClick={close} disabled={saving}>Hủy</button><button className="primary" disabled={saving || !dirty}>{saving ? "Đang lưu…" : savedItem ? "Lưu thay đổi" : "Tạo nhân vật"}</button></div></div>
    </form>
  </section>;
}

function Catalog({ auth, onLogout, onAuthUpdate, initialView = "catalog", settingsOnly = false }) {
  const appearanceContext = useAppearance();
  const [view, setViewState] = useState(initialView);
  const [game, setGame] = useState(appearanceContext.game);
  const [items, setItems] = useState([]);
  const [equipmentDefaults, setEquipmentDefaults] = useState({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [poolFilter, setPoolFilter] = useState("all");
  const [editor, setEditorState] = useState(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [pendingCharacterId, setPendingCharacterId] = useState(() => readAdminRoute().characterId);
  const rosterState = useRef({ dirty: false, saving: false });
  const onRosterState = useCallback((state) => { rosterState.current = state; }, []);
  function mayLeaveRoster() { return !rosterState.current.saving && (!rosterState.current.dirty || window.confirm("Bỏ thay đổi đội hình chưa lưu?")); }
  const editorState = useRef({ dirty: false, saving: false });
  const onEditorState = useCallback((state) => { editorState.current = state; }, []);
  const currentEditorRoute = useRef(null);
  useEffect(() => { currentEditorRoute.current = editor !== undefined ? { game, characterId: editor === null ? "new" : editor.id } : null; }, [editor, game]);
  function setEditor(nextEditor) {
    if (nextEditor !== undefined && !mayLeaveRoster()) return;
    setEditorState(nextEditor);
    writeAdminRoute({ view: "catalog", game, characterId: nextEditor === null ? "new" : nextEditor?.id || "" });
  }
  function setView(nextView, skipEditorGuard = false) {
    if (!mayLeaveRoster()) return;
    if (!skipEditorGuard && (editorState.current.saving || (editorState.current.dirty && !window.confirm("Bỏ các thay đổi chưa lưu?")))) return;
    const view = ADMIN_VIEWS.has(nextView) ? nextView : "catalog";
    setViewState(view);
    setEditorState(undefined);
    writeAdminRoute({ view, game });
  }
  useEffect(() => {
    function handlePopState() {
      const current = currentEditorRoute.current;
      if (!current && !mayLeaveRoster()) {
        writeAdminRoute({ view: "catalog", game: appearanceContext.game });
        return;
      }
      if (current && (editorState.current.saving || (editorState.current.dirty && !window.confirm("Bỏ các thay đổi chưa lưu?")))) {
        writeAdminRoute({ view: "catalog", game: current.game, characterId: current.characterId });
        return;
      }
      const route = readAdminRoute();
      setViewState(route.view);
      setGame(route.game);
      setEditorState(undefined);
      setPendingCharacterId(route.characterId);
      appearanceContext.setGame(route.game);
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [appearanceContext]);
  useEffect(() => { writeAdminRoute({ view, game, characterId: view === "catalog" ? (editor === null ? "new" : editor?.id || pendingCharacterId) : "", section: view === "management" ? readAdminRoute().section : "" }, true); }, [view, game, editor, pendingCharacterId]);
  useEffect(() => {
    if (view !== "catalog") return undefined;
    const controller = new AbortController();
    loadCatalog(auth.token, game, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setItems(result);
        setEquipmentDefaults((current) => Object.hasOwn(current, game) ? current : { ...current, [game]: Object.fromEntries(result.map((item) => [item.id, item.signatureWeapon ? { slug: item.signatureWeapon.slug, name: item.signatureWeapon.name } : null])) });
        if (pendingCharacterId) {
          const target = result.find((item) => item.id === pendingCharacterId);
          if (pendingCharacterId === "new") setEditorState(null);
          else if (target) setEditorState(target);
          else setError("Không tìm thấy hồ sơ nhân vật trong URL này.");
          setPendingCharacterId("");
        }
      }
    }).catch((failure) => { if (!controller.signal.aborted && failure.name !== "AbortError") setError(failure.status === 403 ? "Tài khoản không có quyền quản lý danh mục." : "Không tải được danh mục."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game, pendingCharacterId, version, view]);
  function reload(skipRosterGuard = false) { if (!skipRosterGuard && !mayLeaveRoster()) return; setLoading(true); setError(""); setItems([]); setSelectedIds(new Set()); setSelecting(false); setVersion((v) => v + 1); }
  function changeGame(id) { if (id === game || !mayLeaveRoster()) return; appearanceContext.setGame(id); setLoading(true); setError(""); setItems([]); setSelectedIds(new Set()); setSelecting(false); setEditorState(undefined); setGame(id); writeAdminRoute({ view, game: id }); }
  function toggleSelection(id) { setSelectedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  const visible = items.filter((item) => isManagedCharacter(item) && (filter === "all" || (filter === "active" ? item.active : !item.active)) && (poolFilter === "all" || item.pool === poolFilter) && `${item.name} ${item.slug} ${(item.aliases || []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  if (view === "roster") return <Roster auth={auth} initialGame={game} onClose={() => { setView("catalog"); reload(); }} />;
  if (view === "settingsRoster") return <Roster auth={auth} initialGame={game} settingsOnly onClose={() => setView("settings")} />;
  if (view === "management") return <Management auth={auth} onClose={() => { setView("catalog"); reload(); }} onRouteChange={(section) => writeAdminRoute({ view: "management", game, section })} />;
  if (view === "settings") return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><span>Cài đặt</span>{!settingsOnly && <button className="admin-nav-button" onClick={() => setView("catalog")}>Danh mục</button>}</nav></aside><div className="admin-workspace"><header className="admin-top"><span>Cài đặt</span><div>{auth.user.username} <button className="admin-link" onClick={onLogout}>Đăng xuất</button></div></header><main className="admin-main"><section className="editor"><div className="editor-heading">{!settingsOnly && <button type="button" className="admin-link" onClick={() => setView("catalog")}>← Quay lại</button>}<h2>Cài đặt</h2><p>Đội hình dùng chung với Dashboard và Overlay OBS; giao diện quản trị được lưu riêng trên thiết bị này.</p></div>{auth.user.privateCapabilities?.settings && <div className="settings-card"><h3>Đội hình Home &amp; OBS</h3><p>Chọn và sắp xếp nhân vật hiển thị trong các game.</p><button className="admin-secondary" onClick={() => setView("settingsRoster")}>Quản lý đội hình</button></div>}<div className="settings-card"><h3>Giao diện quản trị</h3><label>Game áp dụng<select value={appearanceContext.game} onChange={(event) => { appearanceContext.setGame(event.target.value); setGame(event.target.value); }}><option value="gi">GI</option><option value="hsr">HSR</option><option value="zzz">ZZZ</option><option value="ww">WW</option></select></label><label>Chủ đề<select value={appearanceContext.appearance.mode} onChange={(event) => appearanceContext.setAppearance({ mode: event.target.value })}><option value="game">Màu theo game</option><option value="neutral">Trung tính</option></select></label><label>Mật độ hiển thị<select value={appearanceContext.appearance.density} onChange={(event) => appearanceContext.setAppearance({ density: event.target.value })}><option value="compact">Gọn</option><option value="comfortable">Vừa</option><option value="spacious">Thoáng</option></select></label></div><PasswordSettings auth={auth} onChanged={onAuthUpdate} /></section></main></div></div>;
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><button className="admin-nav-button" aria-current={view === "catalog" ? "page" : undefined} disabled={bulkBusy || selecting || view === "import"} onClick={() => setView("catalog")}>Quản lý nhân vật</button><button className="admin-nav-button" aria-current={view === "import" ? "page" : undefined} disabled={bulkBusy || selecting || view === "import"} onClick={() => setView("import")}>Import</button><button className="admin-nav-button" disabled={bulkBusy || selecting || view === "import"} onClick={() => setView("roster")}>Roster</button>{(auth.user.privateCapabilities?.analytics || auth.user.privateCapabilities?.operations || auth.user.privateCapabilities?.control) && <button className="admin-nav-button" disabled={bulkBusy || selecting || view === "import"} onClick={() => setView("management")}>Quản trị</button>}<button className="admin-nav-button" disabled={bulkBusy || selecting || view === "import"} onClick={() => setView("settings")}>Cài đặt</button></nav></aside><div className="admin-workspace"><header className="admin-top"><span>Danh mục · {game.toUpperCase()}</span><div>{auth.user.username} <button className="admin-link" onClick={onLogout} disabled={editor !== undefined || view === "import" || bulkBusy}>Đăng xuất</button></div></header><main className={`admin-main${selecting ? " admin-main--selecting" : ""}`}>{view === "import" ? <ImportCharacters token={auth.token} game={game} onClose={() => setView("catalog")} onApplied={() => { setView("catalog"); reload(); }} /> : editor !== undefined ? <Editor key={editor?.id || "new"} item={editor} game={game} token={auth.token} onEditorState={onEditorState} onOpenRoster={() => setView("roster", true)} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); reload(); }} /> : <><div className="admin-page-title"><div><h1>Quản lý nhân vật</h1><p>Chọn một hồ sơ để xem và chỉnh sửa thông tin.</p></div><button className="primary" disabled={bulkBusy || selecting} onClick={() => setEditor(null)}>Thêm nhân vật</button></div><RosterPanel key={game} game={game} token={auth.token} version={version} disabled={bulkBusy || selecting} onState={onRosterState} onSaved={() => reload(true)} /><div className="admin-toolbar"><div className="admin-games" role="group" aria-label="Chọn game">{GAMES.map((id) => <button key={id} aria-pressed={game === id} disabled={bulkBusy} onClick={() => changeGame(id)}>{id.toUpperCase()}</button>)}</div><label><span className="sr-only">Tìm nhân vật</span><input placeholder="Tìm tên hoặc mã…" value={query} disabled={bulkBusy} onChange={(e) => setQuery(e.target.value)} /></label><label><span className="sr-only">Trạng thái</span><select value={filter} disabled={bulkBusy} onChange={(e) => setFilter(e.target.value)}><option value="all">Tất cả trạng thái</option><option value="active">Đang hoạt động</option><option value="hidden">Đang ẩn</option></select></label><label><span className="sr-only">Nhóm nhân vật</span><select value={poolFilter} disabled={bulkBusy} onChange={(event) => setPoolFilter(event.target.value)}><option value="all">Tất cả nhóm</option><option value="limited">Limited</option><option value="standard">Standard</option><option value="event">Sự kiện</option><option value="unknown">Chưa xác định</option></select></label><button className="admin-secondary" disabled={bulkBusy} onClick={() => reload()}>Tải lại</button><button className="admin-secondary" disabled={bulkBusy || selecting || loading || Boolean(error)} onClick={() => { if (mayLeaveRoster()) setSelecting(true); }}>Chọn nhiều</button></div>{loading ? <p role="status">Đang tải danh mục…</p> : error ? <p className="admin-error" role="alert">{error}</p> : <><p className="admin-count">{visible.length} nhân vật</p>{visible.length ? <><CatalogOrderControls items={items} game={game} token={auth.token} disabled={bulkBusy || selecting || filter !== "active" || poolFilter === "all" || Boolean(query.trim())} poolFilter={poolFilter} onSaved={reload} /><div className="admin-grid">{visible.map((item) => selecting ? <label className="admin-card admin-card--select" key={item.id}><input type="checkbox" disabled={bulkBusy} checked={selectedIds.has(item.id)} onChange={() => toggleSelection(item.id)} aria-label={`Chọn ${item.name}`} /><CharacterPortrait key={`${item.id}:${item.image || ""}`} item={item} /><span><strong title={item.name}>{item.name}</strong><small title={item.active ? item.slug : "Đang ẩn"}>{item.active ? item.slug : "Đang ẩn"}</small></span></label> : <button className="admin-card" key={item.id} onClick={() => setEditor(item)}><CharacterPortrait key={`${item.id}:${item.image || ""}`} item={item} /><span><strong title={item.name}>{item.name}</strong><small title={item.active ? item.slug : "Đang ẩn"}>{item.active ? item.slug : "Đang ẩn"}</small></span></button>)}</div></> : <p className="admin-empty">Không có nhân vật phù hợp.</p>}</>}</>}{selecting && view === "catalog" && editor === undefined && <BulkActions token={auth.token} game={game} items={items.filter((item) => selectedIds.has(item.id))} catalogItems={items} defaultEquipmentById={equipmentDefaults[game] || {}} canEditEquipment={auth.user.privateCapabilities?.catalog} visible={visible} onSelectVisible={() => setSelectedIds((current) => new Set([...current, ...visible.map((item) => item.id)]))} onExit={() => { setSelecting(false); setSelectedIds(new Set()); }} onApplied={reload} onBusy={setBulkBusy} />}</main></div></div>;
}

function AdminAppContent() {
  const [auth, setAuth] = useState(null);
  const [checking, setChecking] = useState(true);
  const [failure, setFailure] = useState(false);
  const verify = useCallback(async () => {
    const token = readSessionToken();
    if (!token) { setChecking(false); return; }
    setChecking(true); setFailure(false);
    try { const { user } = await api.session(token); setAuth({ token, user }); }
    catch (error) { if (error instanceof ApiError && error.status === 401) { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(LEGACY_TOKEN_KEY); } else setFailure(true); }
    finally { setChecking(false); }
  }, []);
  useEffect(() => { void verify(); }, [verify]);
  async function logout() { try { await api.logout(auth.token); } catch { /* Clear the local session even if the server is unavailable. */ } finally { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(LEGACY_TOKEN_KEY); setAuth(null); } }
  function updateAuth(result) { saveSession(result); setAuth(result); }
  if (checking) return <main className="login-page" role="status">Đang kiểm tra phiên…</main>;
  if (failure) return <main className="login-page"><div><p role="alert">Không kết nối được máy chủ.</p><button className="primary" onClick={verify}>Thử lại</button></div></main>;
  const settingsOnly = !auth?.user?.privateCapabilities?.catalog && Boolean(auth?.user?.privateCapabilities?.settings);
  const route = readAdminRoute();
  const initialView = settingsOnly ? "settings" : route.view === "settings" && !auth?.user?.privateCapabilities?.settings ? "catalog" : route.view;
  return auth ? <Catalog auth={auth} onLogout={logout} onAuthUpdate={updateAuth} settingsOnly={settingsOnly} initialView={initialView} /> : <Login onLogin={setAuth} />;
}

export default function AdminApp() { return <AppearanceProvider><AdminAppContent /></AppearanceProvider>; }
