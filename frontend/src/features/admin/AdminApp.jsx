import { translate, locale } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import DataWorkspace from "./DataWorkspace.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError, request } from "../../shared/management/api.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { loadCatalog, saveCharacter } from "./catalogApi.js";
import Roster from "./Roster.jsx";
import SettingsWorkspace from "./SettingsWorkspace.jsx";
import AppearanceSettingsScreen from "../settings/AppearanceSettingsScreen.jsx";
import { isManagedCharacter } from "./rosterOrder.js";
import Management from "./Management.jsx";
import ImportCharacters from "./ImportCharacters.jsx";
import BulkActions from "./BulkActions.jsx";
import CatalogOrderControls from "./CatalogOrderControls.jsx";
import { AppearanceProvider, useAppearance } from "./AppearanceContext.jsx";
import AdminPortrait from "./AdminPortrait.jsx";
import AssetLibraryPicker from "./AssetLibraryPicker.jsx";
import { getGameUiMeta } from "../../shared/lib/games/ui.js";
import { useGame } from "../../shared/lib/games/GameContext.jsx";
import { buildAdminPath, parseAdminRoute } from "./adminRoute.js";
import "../../shared/management/styles.css";
import "./admin.css";

const GAMES = ["gi", "hsr", "zzz", "ww"];
const ADMIN_VIEWS = new Set(["catalog", "settings", "settingsRoster", "roster", "management", "import", "assets", "scores", "backup", "integrity", "health"]);

function currentAdminIndex(state = window.history.state) {
  return Number(state?.usr?.adminIndex ?? state?.adminIndex ?? 0);
}

function writeAdminRoute(route, navigate, replace = false) {
  const index = currentAdminIndex();
  const nextIndex = replace ? index : index + 1;
  navigate(buildAdminPath(route), { replace, state: { adminIndex: nextIndex } });
}

function readAdminRoute(fallbackGame = "zzz", pathname = window.location.pathname, search = window.location.search) {
  return parseAdminRoute(pathname, search, fallbackGame)
    || { view: "catalog", game: fallbackGame, characterId: "", section: "" };
}

function AdminTopNavigation({ auth, game, view, disabled, onDashboard, onNavigate, onGameChange, onLogout }) {
  const capabilities = auth.user.privateCapabilities || {};
  const managementAccess = capabilities.analytics || capabilities.operations || capabilities.control;
  const items = [
    managementAccess && { view: "management", label: translate("Tổng quan") },
    capabilities.catalog && { view: "catalog", label: translate("Nhân vật") },
    capabilities.catalog && { view: "roster", label: "Roster" },
    capabilities.catalog && { view: "import", label: "Import" },
    capabilities.operations && { view: "assets", label: translate("Thư viện ảnh") },
    capabilities.operations && { view: "scores", label: translate("Bộ đếm") },
    capabilities.operations && { view: "backup", label: translate("Sao lưu") },
    capabilities.operations && { view: "integrity", label: translate("Kiểm tra dữ liệu") },
    capabilities.operations && { view: "health", label: translate("Hệ thống") },
    capabilities.settings && { view: "settings", label: translate("Cài đặt") },
  ].filter(Boolean);
  const selectedGame = getGameUiMeta(game);

  return (
    <header className="admin-topnav">
      <div className="admin-topnav__identity">
        <button type="button" className="admin-topnav__dashboard" onClick={onDashboard} disabled={disabled}>← Dashboard</button>
        <span className="admin-topnav__divider" aria-hidden="true" />
        <span className="admin-topnav__brand"><strong>Character Counter</strong><small>ADMIN WORKSPACE</small></span>
      </div>
      <label className="admin-topnav__game">
        <span className="sr-only">{translate("Chọn game")}</span>
        {selectedGame.logo ? <img src={selectedGame.logo} alt="" /> : null}
        <select value={game} onChange={(event) => onGameChange(event.target.value)} disabled={disabled || view === "management"} aria-label={translate("Chọn game")}>
          {GAMES.map((id) => <option key={id} value={id}>{id.toUpperCase()}</option>)}
        </select>
        <span aria-hidden="true">⌄</span>
      </label>
      <nav className="admin-topnav__links" aria-label={translate("Khu vực quản trị")}>
        {items.map((item) => (
          <button key={item.view} type="button" aria-current={view === item.view ? "page" : undefined} className="admin-nav-button" disabled={disabled && view !== item.view} onClick={() => onNavigate(item.view)}>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="admin-topnav__account">
        <LanguageSwitch disabled={disabled} />
        <span title={auth.user.username}>{auth.user.username}</span>
        <button className="admin-topnav__logout" type="button" onClick={onLogout} disabled={disabled}>{translate("Đăng xuất")}</button>
      </div>
    </header>
  );
}


const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
const formFor = (item) => ({
  name: item?.name || "", slug: item?.slug || "", aliases: (item?.aliases || []).join("\n"),
  rarity: item?.rarity ?? "", element: item?.element || "", pool: item?.pool || "limited", order: item?.order ?? 0, active: item?.active !== false,
  imagePath: item?.imagePath || "", weaponSlug: item?.signatureWeapon?.slug || "", weaponName: item?.signatureWeapon?.name || "", weaponImagePath: item?.signatureWeapon?.imagePath || "",
  rosterSelected: item?.rosterSelected === true, rosterOrder: item?.rosterOrder ?? "",
});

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
  return src && !failed ? <img src={src} alt={alt} onError={() => setFailed(true)} /> : <div className="character-preview__empty">{src && failed ? translate("Không tải được ảnh") : emptyText}</div>;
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
  const [assetReadOnly, setAssetReadOnly] = useState(false);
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
      .then((data) => { setAssets(data.assets || []); setAssetReadOnly(Boolean(data.readOnly)); })
      .catch((failure) => { if (failure.name !== "AbortError") setAssetError(translate("Không tải được thư viện ảnh. Bạn vẫn có thể upload ảnh mới.")); });
    return () => controller.abort();
  }, [game, token]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function close() { if (!saving && (!dirty || window.confirm(translate("Bỏ các thay đổi chưa lưu?")))) onClose(); }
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
    if (Boolean(form.weaponSlug.trim()) !== Boolean(form.weaponName.trim())) { setError(translate("Nhập cả mã và tên trang bị, hoặc để trống cả hai.")); return; }
    if (form.rosterSelected && !form.active && !savedItem?.rosterSelected) { setError(translate("Chỉ có thể thêm nhân vật đang hoạt động vào roster.")); return; }
    if (form.rosterSelected && form.rosterOrder !== "" && (!Number.isSafeInteger(Number(form.rosterOrder)) || Number(form.rosterOrder) < 0)) { setError(translate("Thứ tự roster phải là số nguyên từ 0 trở lên.")); return; }
    if (files.weapon && !form.weaponSlug.trim()) { setError(translate("Nhập mã và tên trang bị để gán ảnh trang bị.")); return; }
    if (Object.values(files).some((file) => file && (!file.size || file.size > 1048576 || !IMAGE_TYPES.includes(file.type)))) { setError(translate("Chọn ảnh PNG, JPEG, WebP, GIF hoặc AVIF không quá 1 MB.")); return; }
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
      setError(failure instanceof ApiError && failure.status === 503 ? translate("Chưa cấu hình Supabase Storage trên máy chủ.") : translate("Không xác nhận được việc tải ảnh. Hãy kiểm tra thư viện ảnh trước khi thử lại."));
      setSaving(false); return;
    }
    const equipment = form.weaponSlug.trim() ? { slug: form.weaponSlug.trim(), name: form.weaponName.trim() } : null;
    const baseWeapon = savedItem?.signatureWeapon;
    const changedWeapon = (baseWeapon?.slug || "") !== form.weaponSlug.trim() || (baseWeapon?.name || "") !== form.weaponName.trim() || (baseWeapon?.imagePath || "") !== weaponImagePath;
    const payload = { game, name: form.name, pool: form.pool, rarity: form.rarity === "" ? null : Number(form.rarity), element: form.element || null, order: Number(form.order), active: form.active, aliases: [...new Set([...aliasList, aliasDraft.trim()].filter(Boolean))], ...(savedItem ? { expectedRevision: savedItem.revision } : { slug: form.slug }), imagePath: imagePath || null, ...(!savedItem || changedWeapon ? { signatureWeapon: equipment ? { ...equipment, imagePath: weaponImagePath || null } : null } : {}) };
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
      setError(characterSaved ? translate("Đã lưu hồ sơ nhưng chưa cập nhật được roster. Thử lưu lại hoặc mở Roster để kiểm tra.") : failure instanceof ApiError && failure.status === 409 ? translate("Dữ liệu bị trùng hoặc đã thay đổi. Hãy tải lại danh sách trước khi thử lại.") : translate("Không lưu được hồ sơ. Ảnh đã tải lên được giữ lại để bạn thử lưu lại."));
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
      <div className="editor-image-heading"><h4>{title}</h4><span>{changed ? translate("Có thay đổi") : translate("Đang sử dụng")}</span></div>
      <div className="editor-current-image"><PreviewImage key={`${kind}:${savedImage}`} src={savedImage} alt={translate("{} đang sử dụng", title)} emptyText={translate("Chưa có ảnh")} /><div><strong>{translate("Ảnh đang sử dụng")}</strong><small>{savedPath ? savedPath.split("/").pop() : translate("Chưa gán ảnh")}</small>{savedPath && !savedImage && <small>{translate("Không có liên kết xem trước.")}</small>}</div></div>
      <AssetLibraryPicker assets={assets} kind={kind} value={path} onChange={(next) => chooseAsset(kind, next)} label={title} disabled={saving} />
      {assetReadOnly && <small>{translate("Chỉ hiện ảnh đã gán; tải ảnh mới tạm thời chưa khả dụng.")}</small>}
      <label className="editor-upload-label">Upload {title.toLowerCase()}<input key={fileKeys[kind]} type="file" accept={IMAGE_TYPES.join(",")} disabled={saving || assetReadOnly} onChange={(event) => setFile(kind, event.target.files?.[0] || null)} /></label>
      <small>{translate("PNG, JPEG, WebP, GIF hoặc AVIF · tối đa 1 MB")}</small>
      <div className="editor-image-actions"><button type="button" className="admin-secondary" disabled={saving || (!path && !files[kind])} onClick={() => chooseAsset(kind, "")}>{translate("Gỡ ảnh")}</button>{changed && <button type="button" className="admin-secondary" disabled={saving} onClick={() => chooseAsset(kind, savedPath)}>{translate("Khôi phục ảnh đang dùng")}</button>}</div>
      {changed && <small>{!path && !files[kind] ? translate("Ảnh sẽ được gỡ khi lưu.") : translate("Ảnh mới sẽ được gán khi lưu.")}</small>}
    </section>;
  };
  const poolLabel = ({ limited: "Limited", standard: "Standard", event: translate("Sự kiện"), unknown: translate("Chưa xác định") })[form.pool] || form.pool;
  return <section className="editor character-editor">
    <div className="editor-heading character-editor__heading"><div><button type="button" className="admin-link" onClick={close}>{translate("← Danh sách nhân vật")}</button><h2>{savedItem ? translate("Chỉnh sửa nhân vật — {}", savedItem.name) : translate("Thêm nhân vật")}</h2><p>{translate("Thông tin, hình ảnh và đội hình của nhân vật.")}</p></div><span className="character-editor__game">{game.toUpperCase()}</span></div>
    <form onSubmit={submit} onInvalid={(event) => { const input = /** @type {HTMLInputElement} */ (event.target); setError(input.validity?.valueMissing ? translate("Vui lòng nhập tên nhân vật.") : translate("Vui lòng kiểm tra giá trị trong biểu mẫu trước khi lưu.")); }}>
      <div className="character-editor__layout"><div className="character-editor__main">
      <fieldset className="editor-fields"><legend>{translate("Thông tin cơ bản")}</legend>
        <label>{translate("Tên hiển thị")}<input required maxLength={120} value={form.name} onChange={(e) => change("name", e.target.value)} /></label>
        <label>{translate("Độ hiếm")}<select value={form.rarity} onChange={(e) => change("rarity", e.target.value)}><option value="">{translate("Chưa xác định")}</option>{Array.from({ length: 10 }, (_, i) => i + 1).map((number) => <option key={number} value={number}>{number}★</option>)}</select></label>
        <label>{translate("Thuộc tính")}<select value={form.element} onChange={(e) => change("element", e.target.value)}><option value="">{translate("Chưa chọn")}</option>{Object.keys(getGameUiMeta(game).elements).map((element) => <option key={element} value={element}>{element}</option>)}</select></label>
        <label>{translate("Mã nhân vật")} {savedItem && <span className="editor-locked">{translate("🔒 Chỉ đọc")}</span>}<input readOnly={Boolean(savedItem)} value={savedItem ? savedItem.slug : form.slug} placeholder={translate("Tự tạo từ tên nếu để trống")} onChange={(e) => change("slug", e.target.value)} /></label>
        <label>Game <span className="editor-locked">{translate("🔒 Chỉ đọc")}</span><input value={game.toUpperCase()} readOnly /></label>
        <label>{translate("Nhóm")}<select value={form.pool} onChange={(e) => change("pool", e.target.value)}><option value="limited">Limited</option><option value="standard">Standard</option><option value="event">{translate("Sự kiện")}</option><option value="unknown">{translate("Chưa xác định")}</option></select></label>
        <label>{translate("Thứ tự danh mục")}<input type="number" step="1" value={form.order} onChange={(e) => change("order", e.target.value)} /><small>{translate("Vị trí trong danh sách nhân vật, không ảnh hưởng roster.")}</small></label>
        <div className="editor-aliases"><label htmlFor="alias-input">{translate("Tên gọi khác")}</label><div className="editor-tags">{aliasList.map((alias) => <span key={alias}>{alias}<button type="button" aria-label={translate("Xóa tên {}", alias)} onClick={() => change("aliases", aliasList.filter((value) => value !== alias).join("\n"))}>×</button></span>)}</div><div className="editor-alias-input"><input id="alias-input" value={aliasDraft} onChange={(e) => setAliasDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addAlias(); } }} placeholder={translate("Nhập tên rồi nhấn Enter")} /><button type="button" className="admin-secondary" onClick={addAlias}>{translate("Thêm")}</button></div></div>
        <label className="check-label"><input type="checkbox" role="switch" checked={form.active} onChange={(e) => change("active", e.target.checked)} /> {translate("Đang hoạt động")}</label>
      </fieldset>
      <fieldset className="editor-fields character-editor__images"><legend>{translate("Hình ảnh & vũ khí")}</legend>
        {imageFields("character", translate("Ảnh nhân vật"), form.imagePath, savedCharacterPath, savedCharacterImage)}
        <section className="editor-image-group"><h4>{game === "hsr" ? "Light Cone" : game === "zzz" ? "W-Engine" : "Weapon"}</h4><label>{translate("Mã trang bị")}<input value={form.weaponSlug} onChange={(e) => change("weaponSlug", e.target.value)} /></label><label>{translate("Tên trang bị")}<input value={form.weaponName} onChange={(e) => change("weaponName", e.target.value)} /></label>{imageFields("weapon", translate("Ảnh trang bị"), form.weaponImagePath, savedWeaponPath, savedWeaponImage)}</section>
      </fieldset>
      {assetError && <p role="status">{assetError}</p>}
      <fieldset className="editor-fields"><legend>Roster</legend><label className="check-label"><input type="checkbox" checked={form.rosterSelected} onChange={(e) => { const checked = e.target.checked; setForm((current) => ({ ...current, rosterSelected: checked, ...(!checked ? { rosterOrder: "" } : {}) })); }} /> {translate("Chọn vào roster")}</label><label>{translate("Thứ tự roster")}<input type="number" min="0" step="1" disabled={!form.rosterSelected} value={form.rosterOrder} onChange={(e) => change("rosterOrder", e.target.value)} /><small>{translate("Vị trí trong đội hình, bắt đầu từ 0. Bạn có thể kéo thả để sắp xếp tại trang Roster.")}</small></label><button type="button" className="admin-link character-editor__roster-link" onClick={() => { if (!saving && (!dirty || window.confirm(translate("Bỏ các thay đổi chưa lưu để mở Roster?")))) onOpenRoster(); }}>{translate("Mở trang Roster →")}</button></fieldset>
      {savedItem && <details className="character-editor__system"><summary>{translate("Thông tin hệ thống")}</summary><dl><div><dt>ID</dt><dd>{savedItem.id}</dd></div><div><dt>Revision</dt><dd>{savedItem.revision}</dd></div><div><dt>{translate("Ngày tạo")}</dt><dd>{savedItem.createdAt ? new Date(savedItem.createdAt).toLocaleString(locale) : "—"}</dd></div><div><dt>{translate("Cập nhật")}</dt><dd>{savedItem.updatedAt ? new Date(savedItem.updatedAt).toLocaleString(locale) : "—"}</dd></div></dl></details>}
      </div>
      <aside className="character-preview" aria-label={translate("Xem trước hồ sơ")}><div className="character-preview__sticky"><div className="character-preview__heading"><div><h3>{translate("Xem trước hồ sơ")}</h3><p>{translate("Cập nhật theo thay đổi của bạn")}</p></div><span>{game.toUpperCase()}</span></div><div className="character-preview__portrait"><PreviewImage key={`character:${characterPreview}`} src={characterPreview} alt={translate("Xem trước ảnh nhân vật")} emptyText={translate("Chưa có ảnh nhân vật")} /></div><div className="character-preview__identity"><h4>{form.name || translate("Tên nhân vật")}</h4><p>{form.rarity ? `${form.rarity}★` : translate("Chưa đặt độ hiếm")} <span>·</span> {poolLabel} <span>·</span> {game.toUpperCase()}</p></div><div className="character-preview__weapon"><span>{translate("Vũ khí trấn")}</span><div className="character-preview__weapon-card"><div className="character-preview__weapon-image"><PreviewImage key={`weapon:${weaponPreview}`} src={weaponPreview} alt={translate("Xem trước ảnh trang bị")} emptyText="◇" /></div><div><strong>{form.weaponName || translate("Chưa có vũ khí")}</strong><small>{form.weaponSlug || translate("Chưa liên kết trang bị")}</small></div></div></div></div></aside>
      </div>
      <div className="character-editor__savebar"><div className="character-editor__save-status">{error && <p role="alert" className="admin-error">{error}</p>}<span role="status" className={dirty ? "is-dirty" : ""}>{dirty ? translate("● Có thay đổi chưa lưu") : translate("Đã đồng bộ")}</span></div><div className="editor-actions"><button type="button" className="admin-secondary" onClick={close} disabled={saving}>{translate("Hủy")}</button><button className="primary" disabled={saving || !dirty}>{saving ? translate("Đang lưu…") : savedItem ? translate("Lưu thay đổi") : translate("Tạo nhân vật")}</button></div></div>
    </form>
  </section>;
}

function Catalog({ auth, onLogout, initialView = "catalog", settingsOnly = false }) {
  const { game: appearanceGame, setGame: setAppearanceGame } = useAppearance();
  const { gameId: appGameId, setGameId: setAppGameId } = useGame();
  const location = useLocation();
  const navigate = useNavigate();
  const initialRoute = readAdminRoute(appearanceGame);
  const activeRoute = readAdminRoute(initialRoute.game, location.pathname, location.search);
  const [view, setViewState] = useState(initialView);
  const settingsNavigation = useRef(null);
  const historyRoute = useRef({ index: currentAdminIndex(), url: `${window.location.pathname}${window.location.search}` });
  const allowedView = useCallback((requested) => {
    if (settingsOnly) return "settings";
    if (["settings", "settingsRoster"].includes(requested)) return auth.user.privateCapabilities?.settings ? "settings" : "catalog";
    if (requested === "management" && !["control", "analytics", "operations"].some((key) => auth.user.privateCapabilities?.[key])) return "catalog";
    return requested;
  }, [settingsOnly, auth.user]);

  const [game, setGame] = useState(initialRoute.game);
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
  const [pendingCharacterId, setPendingCharacterId] = useState(initialRoute.characterId);
  const rosterState = useRef({ dirty: false, saving: false });
  const onRosterState = useCallback((state) => { rosterState.current = state; }, []);
  function mayLeaveRoster() { return !rosterState.current.saving && (!rosterState.current.dirty || window.confirm(translate("Bỏ thay đổi đội hình chưa lưu?"))); }
  const editorState = useRef({ dirty: false, saving: false });
  const [navigationSaving, setNavigationSaving] = useState(false);
  const onEditorState = useCallback((state) => { editorState.current = state; setNavigationSaving(Boolean(state.saving)); }, []);
  const mayLeaveActiveDraft = useCallback(() => {
    if (editorState.current.saving) return false;
    if (!editorState.current.dirty) return true;
    return window.confirm(view === "import" ? translate("Bỏ dữ liệu import chưa áp dụng?") : translate("Bỏ các thay đổi chưa lưu?"));
  }, [view]);
  const currentEditorRoute = useRef(null);
  useEffect(() => { currentEditorRoute.current = editor !== undefined ? { game, characterId: editor === null ? "new" : editor.id } : null; }, [editor, game]);
  useEffect(() => {
    setAppearanceGame(game);
    if (appGameId !== game) setAppGameId(game);
  }, [setAppearanceGame, appGameId, setAppGameId, game]);
  function setEditor(nextEditor) {
    if (nextEditor !== undefined && !mayLeaveRoster()) return;
    setEditorState(nextEditor);
    writeAdminRoute({ view: "catalog", game, characterId: nextEditor === null ? "new" : nextEditor?.id || "" }, navigate);
  }
  function setView(nextView, skipEditorGuard = false, skipSettingsGuard = false) {
    if (view === "settings" && !skipSettingsGuard && settingsNavigation.current) {
      settingsNavigation.current.leave(() => setView(nextView, skipEditorGuard, true));
      return;
    }
    if (!mayLeaveRoster()) return;
    if (!skipEditorGuard && !mayLeaveActiveDraft()) return;
    const nextAllowedView = allowedView(ADMIN_VIEWS.has(nextView) ? nextView : "catalog");
    const currentRoute = readAdminRoute(game);
    const managementSection = currentRoute.section || (auth.user.privateCapabilities?.analytics ? "analytics" : auth.user.privateCapabilities?.operations ? "operations" : "accounts");
    setViewState(nextAllowedView);
    setEditorState(undefined);
    writeAdminRoute({ view: nextAllowedView, game, section: nextAllowedView === "management" ? managementSection : "" }, navigate);
  }
  useEffect(() => {
    function handlePopState(event) {
      const target = readAdminRoute(game);
      const currentUrl = historyRoute.current.url;
      const currentIndex = historyRoute.current.index;
      const restoreCurrent = () => navigate(currentUrl, { replace: true, state: { adminIndex: currentIndex } });
      if (settingsNavigation.current?.pending || settingsNavigation.current?.busy) {
        restoreCurrent();
        settingsNavigation.current.leave(() => {
          if (!target || target.view === "invalid") return;
          const nextView = allowedView(target.view);
          setGame(target.game);
          setAppearanceGame(target.game);
          setAppGameId(target.game);
          setViewState(nextView);
          setEditorState(undefined);
          setPendingCharacterId(target.characterId);
          writeAdminRoute({ ...target, view: nextView }, navigate, true);
        });
        return;
      }
      const current = currentEditorRoute.current;
      if (!current && !mayLeaveRoster()) {
        restoreCurrent();
        return;
      }
      if ((current || view === "import") && !mayLeaveActiveDraft()) {
        restoreCurrent();
        return;
      }
      if (!target || target.view === "invalid") return;
      setViewState(allowedView(target.view));
      setGame(target.game);
      setEditorState(undefined);
      setPendingCharacterId(target.characterId);
      setAppearanceGame(target.game);
      setAppGameId(target.game);
      historyRoute.current = { index: currentAdminIndex(event.state), url: `${window.location.pathname}${window.location.search}` };
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [setAppearanceGame, setAppGameId, allowedView, game, navigate, mayLeaveActiveDraft, view]);
  useEffect(() => {
    const route = { view, game, characterId: view === "catalog" ? (editor === null ? "new" : editor?.id || pendingCharacterId) : "", section: view === "management" || view === "settings" ? activeRoute.section : "" };
    writeAdminRoute(route, navigate, true);
    historyRoute.current = { index: currentAdminIndex(), url: `${window.location.pathname}${window.location.search}` };
  }, [view, game, editor, pendingCharacterId, activeRoute.section, navigate]);
  useEffect(() => {
    if (!["catalog","assets"].includes(view)) return undefined;
    const controller = new AbortController();
    loadCatalog(auth.token, game, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setItems(result);
        setEquipmentDefaults((current) => Object.hasOwn(current, game) ? current : { ...current, [game]: Object.fromEntries(result.map((item) => [item.id, item.signatureWeapon ? { slug: item.signatureWeapon.slug, name: item.signatureWeapon.name } : null])) });
        if (pendingCharacterId) {
          const target = result.find((item) => item.id === pendingCharacterId);
          if (pendingCharacterId === "new") setEditorState(null);
          else if (target) setEditorState(target);
          else setError(translate("Không tìm thấy hồ sơ nhân vật trong URL này."));
          setPendingCharacterId("");
        }
      }
    }).catch((failure) => { if (!controller.signal.aborted && failure.name !== "AbortError") setError(failure.status === 403 ? translate("Tài khoản không có quyền quản lý danh mục.") : translate("Không tải được danh mục.")); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game, pendingCharacterId, version, view]);
  function reload() { if (!mayLeaveRoster()) return; setLoading(true); setError(""); setItems([]); setSelectedIds(new Set()); setSelecting(false); setVersion((v) => v + 1); }
  function changeGame(id, skipRosterGuard = false) {
    if (id === game || (!skipRosterGuard && !mayLeaveRoster())) return;
    setAppearanceGame(id); setAppGameId(id); setLoading(true); setError(""); setItems([]); setSelectedIds(new Set()); setSelecting(false); setEditorState(undefined); setGame(id);
    writeAdminRoute({ view, game: id, section: view === "management" || view === "settings" ? activeRoute.section : "" }, navigate);
  }
  function requestNavigation(action) {
    if (view === "settings" && settingsNavigation.current) { settingsNavigation.current.leave(action); return; }
    if (!mayLeaveRoster()) return;
    if (!mayLeaveActiveDraft()) return;
    action();
  }
  function navigateToDashboard() { requestNavigation(() => navigate("/")); }
  function requestLogout() { requestNavigation(onLogout); }
  function changeGameFromNavigation(nextGame) { requestNavigation(() => changeGame(nextGame, true)); }
  function toggleSelection(id) { setSelectedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  const visible = items.filter((item) => isManagedCharacter(item) && (filter === "all" || (filter === "active" ? item.active : !item.active)) && (poolFilter === "all" || item.pool === poolFilter) && `${item.name} ${item.slug} ${(item.aliases || []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  function frame(children, disableNavigation = bulkBusy || selecting || navigationSaving) {
    return <div className="admin-app-shell">
      <AdminTopNavigation auth={auth} game={game} view={view} disabled={disableNavigation} onDashboard={navigateToDashboard} onNavigate={setView} onGameChange={changeGameFromNavigation} onLogout={requestLogout} />
      <div className="admin-workspace">{children}</div>
    </div>;
  }

  if (["assets","scores","backup","integrity","health"].includes(view)) return frame(error && view === "assets" ? <p role="alert">{error}</p> : <DataWorkspace key={game + view} auth={auth} game={game} view={view} items={items} reload={reload} close={() => setView("catalog")} />);
  if (view === "roster") return frame(<Roster auth={auth} initialGame={game} onGameChange={changeGame} onState={onRosterState} onClose={() => { setView("catalog"); reload(); }} />);
  if (view === "management") return frame(<Management auth={auth} onClose={navigateToDashboard} onRouteChange={(section) => writeAdminRoute({ view: "management", game, section }, navigate)} />);
  if (view === "settings") return frame(activeRoute.section === "appearance"
    ? <AppearanceSettingsScreen gameId={game} />
    : <main className="admin-main"><SettingsWorkspace key={game} auth={auth} game={game} navigationRef={settingsNavigation} onGameChange={(next) => { setAppearanceGame(next); setAppGameId(next); setGame(next); writeAdminRoute({ view: "settings", game: next, section: activeRoute.section }, navigate); }} /></main>);

  return frame(
    <main className={selecting ? "admin-main admin-main--selecting" : "admin-main"}>
      {view === "import" ? (
        <ImportCharacters key={game} token={auth.token} game={game} onDraftState={onEditorState} onClose={() => setView("catalog")} onApplied={() => { setView("catalog"); reload(); }} />
      ) : editor !== undefined ? (
        <Editor key={editor?.id || "new"} item={editor} game={game} token={auth.token} onEditorState={onEditorState} onOpenRoster={() => setView("roster", true)} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); reload(); }} />
      ) : (
        <>
          <div className="admin-page-title">
            <div><h1>{translate("Quản lý nhân vật")}</h1><p>{translate("Chọn một hồ sơ để xem và chỉnh sửa thông tin.")}</p></div>
            <button className="primary" disabled={bulkBusy || selecting} onClick={() => setEditor(null)}>{translate("Thêm nhân vật")}</button>
          </div>
          <div className="admin-toolbar">
            <label><span className="sr-only">{translate("Tìm nhân vật")}</span><input placeholder={translate("Tìm tên hoặc mã…")} value={query} disabled={bulkBusy} onChange={(event) => setQuery(event.target.value)} /></label>
            <label><span className="sr-only">{translate("Trạng thái")}</span><select value={filter} disabled={bulkBusy} onChange={(event) => setFilter(event.target.value)}><option value="all">{translate("Tất cả trạng thái")}</option><option value="active">{translate("Đang hoạt động")}</option><option value="hidden">{translate("Đang ẩn")}</option></select></label>
            <label><span className="sr-only">{translate("Nhóm nhân vật")}</span><select value={poolFilter} disabled={bulkBusy} onChange={(event) => setPoolFilter(event.target.value)}><option value="all">{translate("Tất cả nhóm")}</option><option value="limited">Limited</option><option value="standard">Standard</option><option value="event">{translate("Sự kiện")}</option><option value="unknown">{translate("Chưa xác định")}</option></select></label>
            <button className="admin-secondary" disabled={bulkBusy} onClick={() => reload()}>{translate("Tải lại")}</button>
            <button className="admin-secondary" disabled={bulkBusy || selecting || loading || Boolean(error)} onClick={() => { if (mayLeaveRoster()) setSelecting(true); }}>{translate("Chọn nhiều")}</button>
          </div>
          {loading ? <p role="status">{translate("Đang tải danh mục…")}</p> : error ? <p className="admin-error" role="alert">{error}</p> : <>
            <div className="admin-count"><span>{visible.length} {translate("nhân vật")}</span><span>{game.toUpperCase()} {translate("· Danh mục")}</span></div>
            {visible.length ? <>
              <CatalogOrderControls items={items} game={game} token={auth.token} disabled={bulkBusy || selecting || filter !== "active" || poolFilter === "all" || Boolean(query.trim())} poolFilter={poolFilter} onSaved={reload} />
              <div className="admin-grid" role="table" aria-label={translate("Danh mục nhân vật")}>
                <div className="admin-catalog-header" role="row">{selecting && <span role="columnheader" aria-label={translate("Chọn")} />}<span role="columnheader">#</span><span role="columnheader">{translate("Nhân vật")}</span><span role="columnheader">Slug</span><span role="columnheader">{translate("Độ hiếm")}</span><span role="columnheader">{translate("Nhóm")}</span><span role="columnheader">{translate("Trạng thái")}</span><span role="columnheader">{translate("Thao tác")}</span></div>
                {visible.map((item, index) => {
                  const rowContent = <><span className="admin-row-index">{index + 1}</span><span className="admin-row-person"><AdminPortrait key={item.id + ":" + (item.image || "")} item={item} /><span className="admin-row-character"><strong title={item.name}>{item.name}</strong></span></span><span className="admin-row-slug">{item.slug}</span><span className="admin-row-rarity">{item.rarity ? item.rarity + "★" : "—"}</span><span className="admin-row-pool">{item.pool === "limited" ? translate("Giới hạn") : item.pool === "standard" ? translate("Thường") : item.pool === "event" ? translate("Sự kiện") : translate("Khác")}</span><span className={item.active ? "admin-row-status is-active" : "admin-row-status"}><i aria-hidden="true" />{item.active ? translate("Đang hoạt động") : translate("Đang ẩn")}</span><span className="admin-row-action">{selecting ? translate("Chọn") : translate("Sửa →")}</span></>;
                  return selecting ? <label className="admin-card admin-card--row admin-card--select" key={item.id} role="row"><input type="checkbox" disabled={bulkBusy} checked={selectedIds.has(item.id)} onChange={() => toggleSelection(item.id)} aria-label={translate("Chọn ") + item.name} />{rowContent}</label> : <button className="admin-card admin-card--row" role="row" key={item.id} onClick={() => setEditor(item)}>{rowContent}</button>;
                })}
              </div>
            </> : <p className="admin-empty">{translate("Không có nhân vật phù hợp.")}</p>}
          </>}
        </>
      )}
      {selecting && view === "catalog" && editor === undefined && <BulkActions token={auth.token} game={game} items={items.filter((item) => selectedIds.has(item.id))} catalogItems={items} defaultEquipmentById={equipmentDefaults[game] || {}} canEditEquipment={auth.user.privateCapabilities?.catalog} visible={visible} onSelectVisible={() => setSelectedIds((current) => new Set([...current, ...visible.map((item) => item.id)]))} onExit={() => { setSelecting(false); setSelectedIds(new Set()); }} onApplied={reload} onBusy={setBulkBusy} />}
    </main>,
  );
}

function AdminAppContent() {
  const { user, authReady, logout } = useAuth();
  if (!authReady) return <main className="admin-loading" role="status">{translate("Đang xác minh phiên đăng nhập…")}</main>;
  if (!user) return null;

  const capabilities = user.privateCapabilities || {};
  const hasAdminAccess = capabilities.catalog || capabilities.settings || capabilities.analytics || capabilities.operations || capabilities.control;
  if (!hasAdminAccess) return <main className="admin-loading"><p role="alert">{translate("Tài khoản không có quyền truy cập quản trị.")}</p><button className="admin-secondary" onClick={logout}>{translate("Đăng xuất")}</button></main>;

  const route = readAdminRoute();
  const settingsOnly = !capabilities.catalog && Boolean(capabilities.settings) && !capabilities.analytics && !capabilities.operations && !capabilities.control;
  const initialView = settingsOnly ? "settings" : route.view === "settings" && !capabilities.settings ? "catalog" : route.view;
  return <Catalog auth={{ user, token: user.token }} onLogout={logout} settingsOnly={settingsOnly} initialView={initialView} />;
}

export default function AdminApp() { return <AppearanceProvider><AdminAppContent /></AppearanceProvider>; }
