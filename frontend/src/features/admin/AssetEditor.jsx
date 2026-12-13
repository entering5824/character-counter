import { translate } from "../../shared/i18n/language.js";
import { useEffect, useState } from "react";
import AssetLibraryPicker from "./AssetLibraryPicker.jsx";
import { assetUsage, ASSET_USAGE } from "./asset-library.js";
import { request, ApiError } from "../../shared/management/api.js";

function UploadControl({ kind, disabled, onUpload }) {
  const [file, setFile] = useState(null);
  const [inputVersion, setInputVersion] = useState(0);
  async function submit() {
    if (!file) return;
    const succeeded = await onUpload(kind, file);
    if (succeeded) { setFile(null); setInputVersion((value) => value + 1); }
  }
  return <div className="asset-upload"><label>{translate("Chọn file ảnh")}<input key={inputVersion} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={disabled} onChange={(event) => setFile(event.target.files?.[0] || null)} /></label><button type="button" className="admin-secondary" disabled={disabled || !file} onClick={submit}>{translate("Tải ảnh lên")}</button></div>;
}

export default function AssetEditor({ auth, game, item, onClose, onSaved }) {
  const [assets, setAssets] = useState([]);
  const [readOnly, setReadOnly] = useState(false);
  const [newPaths, setNewPaths] = useState([]);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [issues, setIssues] = useState([]);
  const [assetFilter, setAssetFilter] = useState("used");
  const [managedPath, setManagedPath] = useState("");
  const [characterPath, setCharacterPath] = useState(item.imagePath || "");
  const [weaponPath, setWeaponPath] = useState(item.signatureWeapon?.imagePath || "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const dirty = characterPath !== (item.imagePath || "") || weaponPath !== (item.signatureWeapon?.imagePath || "");
  useEffect(() => {
    const controller = new AbortController();
    request(`/api/admin/assets?game=${game}`, { token: auth.token, signal: controller.signal }).then((result) => { if (!controller.signal.aborted) { setAssets(result.assets); setReadOnly(Boolean(result.readOnly)); setIssues(result.issues || []); } }).catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 503 ? translate("Chưa cấu hình thư viện ảnh.") : translate("Không tải được thư viện ảnh.")); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function close() { if (!saving && !uploading && (!dirty || window.confirm(translate("Bỏ các thay đổi ảnh chưa lưu?")))) onClose(); }
  async function upload(kind, file) {
    if (uploading || saving) return false;
    if (!file.size || file.size > 1048576 || !["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type)) { setError(translate("Chọn ảnh PNG, JPEG, WebP, GIF hoặc AVIF không quá 1 MB.")); return false; }
    setUploading(true); setError(""); setNotice("");
    let uploaded = false;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      const result = await request(`/api/admin/roster-assets/upload?game=${game}`, { token: auth.token, method: "POST", body: { kind, type: file.type, name: file.name, data: btoa(binary) } });
      uploaded = true;
      setNewPaths((current) => [...current, result.storagePath]);
      const fresh = await request(`/api/admin/assets?game=${game}`, { token: auth.token });
      setAssets(fresh.assets); setIssues(fresh.issues || []);
      if (!fresh.assets.some((asset) => asset.storagePath === result.storagePath && asset.kind === kind && asset.ready)) {
        setNotice(translate("Ảnh đã tải lên nhưng chưa xuất hiện trong thư viện. Hãy mở lại màn hình sau ít phút."));
      } else {
        if (kind === "character") setCharacterPath(result.storagePath); else setWeaponPath(result.storagePath);
        setNotice(translate("Ảnh đã tải lên. Bấm Lưu ảnh để gán cho hồ sơ."));
      }
      return true;
    } catch {
      setError(uploaded ? translate("Ảnh đã tải lên nhưng không tải lại được thư viện. Hãy mở lại màn hình để kiểm tra.") : translate("Không xác nhận được việc tải ảnh. Hãy kiểm tra lại thư viện trước khi thử lại."));
      return uploaded;
    } finally { setUploading(false); }
  }
  async function manageAsset(action, file) {
    if (!managedPath || uploading || saving) return;
    setUploading(true); setError(""); setNotice("");
    try {
      if (action === "delete") {
        if (!window.confirm(translate("Xóa ảnh này khỏi thư viện? Thao tác không thể hoàn tác."))) return;
        await request(`/api/admin/assets?game=${game}`, { token: auth.token, method: "DELETE", body: { storagePath: managedPath } });
      } else {
        if (!file?.size || file.size > 1048576 || !["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type)) { setError(translate("Chọn ảnh PNG, JPEG, WebP, GIF hoặc AVIF không quá 1 MB.")); return; }
        const bytes = new Uint8Array(await file.arrayBuffer()); let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
        await request(`/api/admin/assets/replace?game=${game}`, { token: auth.token, method: "PUT", body: { storagePath: managedPath, type: file.type, data: btoa(binary) } });
      }
      const fresh = await request(`/api/admin/assets?game=${game}`, { token: auth.token }); setAssets(fresh.assets); setIssues(fresh.issues || []);
      if (action === "delete") setManagedPath("");
      setNotice(action === "delete" ? translate("Đã xóa ảnh khỏi thư viện.") : translate("Đã thay thế nội dung ảnh tại cùng đường dẫn."));
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? translate("Ảnh đang được nhân vật hoặc manifest sử dụng. Hãy bỏ gán ảnh trước khi xóa.") : translate("Không thể hoàn tất thao tác với ảnh. Hãy tải lại thư viện để kiểm tra."));
    } finally { setUploading(false); }
  }
  async function save(event) {
    event.preventDefault(); if (!dirty || saving || loading || uploading) return;
    const body = { expectedRevision: item.revision };
    if (characterPath !== (item.imagePath || "")) body.characterAssetPath = characterPath || null;
    if (weaponPath !== (item.signatureWeapon?.imagePath || "")) body.weaponAssetPath = weaponPath || null;
    setSaving(true); setError("");
    try { await request(`/api/admin/roster-assets/${encodeURIComponent(item.id)}?game=${game}`, { token: auth.token, method: "PATCH", body }); onSaved(); }
    catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? translate("Hồ sơ đã thay đổi. Hãy quay lại và tải lại trước khi lưu.") : translate("Không lưu được ảnh. Kiểm tra thư viện và thử lại.")); }
    finally { setSaving(false); }
  }
  const selectedCharacter = assets.find((asset) => asset.storagePath === characterPath && asset.kind === "character");
  const selectedWeapon = assets.find((asset) => asset.storagePath === weaponPath && asset.kind === "weapon");
  const managedAsset = assets.find((asset) => asset.storagePath === managedPath);
  const visibleAssets = assets.filter((asset) => (assetFilter === "all" || (assetFilter === "empty" ? !asset.ready : assetFilter === "mismatch" ? asset.assignedTo?.some((reference) => reference.kind !== asset.kind) : assetUsage(asset) === assetFilter)) && `${asset.storagePath} ${(asset.assignedTo || []).map((reference) => reference.characterName).join(" ")}`.toLocaleLowerCase().includes(libraryQuery.trim().toLocaleLowerCase()));
  const missingReferences = issues.filter((issue) => issue.type === "missing-reference");
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><span aria-current="page">{translate("Hình ảnh")}</span></nav></aside><div className="admin-workspace"><header className="admin-top"><span>{translate("Hình ảnh ·")} {game.toUpperCase()}</span><span>{auth.user.username}</span></header><main className="admin-main"><section className="editor"><button type="button" className="admin-link" onClick={close}>← Roster</button><div className="editor-heading"><h2>{item.name}</h2><p>{translate("Chọn ảnh từ thư viện của game. Mã trang bị hiện tại được giữ nguyên.")}</p></div>{error && <p className="admin-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}{loading ? <p role="status">{translate("Đang tải thư viện ảnh…")}</p> : <form onSubmit={save}><div className="asset-blocks"><section className="asset-block"><h3>{translate("Ảnh nhân vật")}</h3>{selectedCharacter?.url && <img className="asset-preview" src={selectedCharacter.url} alt={translate("Ảnh nhân vật xem trước")} />}<AssetLibraryPicker assets={assets} kind="character" value={characterPath} onChange={setCharacterPath} label={translate("Ảnh nhân vật")} disabled={saving || uploading} newPaths={newPaths} /><UploadControl kind="character" disabled={readOnly || saving || uploading} onUpload={upload} />{characterPath && !assets.some((asset) => asset.storagePath === characterPath && asset.ready) && <p className="admin-error">{translate("Đường dẫn ảnh nhân vật không có file khả dụng trong thư viện.")}</p>}</section><section className="asset-block"><h3>{translate("Ảnh trang bị")}</h3>{selectedWeapon?.url && <img className="asset-preview" src={selectedWeapon.url} alt={translate("Ảnh trang bị xem trước")} />}<AssetLibraryPicker assets={assets} kind="weapon" value={weaponPath} onChange={setWeaponPath} label={translate("Ảnh trang bị")} disabled={saving || uploading || !item.signatureWeapon?.slug} newPaths={newPaths} /><UploadControl kind="weapon" disabled={readOnly || saving || uploading || !item.signatureWeapon?.slug} onUpload={upload} />{weaponPath && !assets.some((asset) => asset.storagePath === weaponPath && asset.ready) && <p className="admin-error">{translate("Đường dẫn ảnh trang bị không có file khả dụng trong thư viện.")}</p>}{!item.signatureWeapon?.slug && <p>{translate("Nhân vật chưa có trang bị liên kết.")}</p>}</section></div><section className="asset-block asset-library-manager"><h3>{translate("Kiểm tra thư viện ảnh")}</h3>{readOnly && <p>{translate("Chỉ hiện ảnh đã gán. Tải lên, thay thế và xóa file tạm thời chưa khả dụng.")}</p>}<p>{translate("Đang dùng:")} {assets.filter((asset) => assetUsage(asset) === "used").length} {translate("· Nguồn nhập:")} {assets.filter((asset) => assetUsage(asset) === "source").length} {translate("· Chưa dùng:")} {assets.filter((asset) => assetUsage(asset) === "unused").length}</p><label>{translate("Tìm file hoặc nhân vật")}<input value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} /></label><p>{translate("Ảnh trống:")} {issues.filter((issue) => issue.type === "empty-object").length} {translate("· Chưa gán:")} {issues.filter((issue) => issue.type === "unassigned").length} {translate("· Sai loại:")} {issues.filter((issue) => issue.type === "wrong-kind").length} {translate("· Đường dẫn mất file:")} {missingReferences.length}</p><div className="asset-filters" role="group" aria-label={translate("Lọc tình trạng ảnh")}>{[["used", translate("Đang dùng")], ["source", translate("Nguồn nhập")], ["unused", translate("Chưa dùng")], ["all", translate("Tất cả")], ["empty", translate("Ảnh trống")], ["mismatch", translate("Sai loại")]].map(([value, label]) => <button type="button" key={value} className="admin-secondary" aria-pressed={assetFilter === value} onClick={() => setAssetFilter(value)}>{label}</button>)}</div>{missingReferences.length > 0 && <div className="asset-issues"><strong>{translate("Đường dẫn được hồ sơ tham chiếu nhưng không có trong Storage")}</strong><ul>{missingReferences.slice(0, 12).map((issue) => <li key={issue.storagePath}><code>{issue.storagePath}</code> · {(issue.references || []).map((reference) => reference.characterName).join(", ")}</li>)}</ul>{missingReferences.length > 12 && <p>{translate("Còn")} {missingReferences.length - 12} {translate("tham chiếu lỗi khác.")}</p>}</div>}<label>{translate("Ảnh trong thư viện")}<select disabled={saving || uploading} value={managedPath} onChange={(event) => setManagedPath(event.target.value)}><option value="">{translate("Chọn ảnh (")}{visibleAssets.length})</option>{visibleAssets.map((asset) => <option key={asset.storagePath} value={asset.storagePath}>{asset.kind === "character" ? translate("Nhân vật") : translate("Trang bị")} · {asset.storagePath.split("/").pop()} · {asset.ready ? translate("{} · {} hồ sơ", ASSET_USAGE[assetUsage(asset)], asset.referenceCount) : translate("file trống")}</option>)}</select></label>{managedAsset?.url && <img className="asset-preview" src={managedAsset.url} alt={translate("Ảnh đang quản lý")} />}<label>{translate("File thay thế")}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={readOnly || !managedPath || saving || uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void manageAsset("replace", file); event.target.value = ""; }} /></label><button type="button" className="admin-secondary admin-destructive" disabled={readOnly || !managedPath || saving || uploading || managedAsset?.protected || managedPath === characterPath || managedPath === weaponPath} onClick={() => manageAsset("delete")}>{translate("Xóa ảnh khỏi thư viện")}</button></section><div className="editor-actions"><button type="button" className="admin-secondary" onClick={close} disabled={saving || uploading}>{translate("Hủy")}</button><button className="primary" disabled={!dirty || saving || uploading}>{saving ? translate("Đang lưu…") : translate("Lưu ảnh")}</button></div></form>}</section></main></div></div>;
}
