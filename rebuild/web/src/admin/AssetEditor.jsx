import { useEffect, useState } from "react";
import { request, ApiError } from "../api.js";

function UploadControl({ kind, disabled, onUpload }) {
  const [file, setFile] = useState(null);
  const [inputVersion, setInputVersion] = useState(0);
  async function submit() {
    if (!file) return;
    const succeeded = await onUpload(kind, file);
    if (succeeded) { setFile(null); setInputVersion((value) => value + 1); }
  }
  return <div className="asset-upload"><label>Chọn file ảnh<input key={inputVersion} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={disabled} onChange={(event) => setFile(event.target.files?.[0] || null)} /></label><button type="button" className="admin-secondary" disabled={disabled || !file} onClick={submit}>Tải ảnh lên</button></div>;
}

export default function AssetEditor({ auth, game, item, onClose, onSaved }) {
  const [assets, setAssets] = useState([]);
  const [issues, setIssues] = useState([]);
  const [assetFilter, setAssetFilter] = useState("all");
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
    request(`/api/admin/assets?game=${game}`, { token: auth.token, signal: controller.signal }).then((result) => { if (!controller.signal.aborted) { setAssets(result.assets); setIssues(result.issues || []); } }).catch((failure) => { if (!controller.signal.aborted) setError(failure.status === 503 ? "Chưa cấu hình thư viện ảnh." : "Không tải được thư viện ảnh."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [auth.token, game]);
  useEffect(() => {
    function warn(event) { if (dirty) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function close() { if (!saving && !uploading && (!dirty || window.confirm("Bỏ các thay đổi ảnh chưa lưu?"))) onClose(); }
  async function upload(kind, file) {
    if (uploading || saving) return false;
    if (!file.size || file.size > 1048576 || !["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type)) { setError("Chọn ảnh PNG, JPEG, WebP, GIF hoặc AVIF không quá 1 MB."); return false; }
    setUploading(true); setError(""); setNotice("");
    let uploaded = false;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      const result = await request(`/api/admin/roster-assets/upload?game=${game}`, { token: auth.token, method: "POST", body: { kind, type: file.type, name: file.name, data: btoa(binary) } });
      uploaded = true;
      const fresh = await request(`/api/admin/assets?game=${game}`, { token: auth.token });
      setAssets(fresh.assets); setIssues(fresh.issues || []);
      if (!fresh.assets.some((asset) => asset.storagePath === result.storagePath && asset.kind === kind && asset.ready)) {
        setNotice("Ảnh đã tải lên nhưng chưa xuất hiện trong thư viện. Hãy mở lại màn hình sau ít phút.");
      } else {
        if (kind === "character") setCharacterPath(result.storagePath); else setWeaponPath(result.storagePath);
        setNotice("Ảnh đã tải lên. Bấm Lưu ảnh để gán cho hồ sơ.");
      }
      return true;
    } catch {
      setError(uploaded ? "Ảnh đã tải lên nhưng không tải lại được thư viện. Hãy mở lại màn hình để kiểm tra." : "Không xác nhận được việc tải ảnh. Hãy kiểm tra lại thư viện trước khi thử lại.");
      return uploaded;
    } finally { setUploading(false); }
  }
  async function manageAsset(action, file) {
    if (!managedPath || uploading || saving) return;
    setUploading(true); setError(""); setNotice("");
    try {
      if (action === "delete") {
        if (!window.confirm("Xóa ảnh này khỏi thư viện? Thao tác không thể hoàn tác.")) return;
        await request(`/api/admin/assets?game=${game}`, { token: auth.token, method: "DELETE", body: { storagePath: managedPath } });
      } else {
        if (!file?.size || file.size > 1048576 || !["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type)) { setError("Chọn ảnh PNG, JPEG, WebP, GIF hoặc AVIF không quá 1 MB."); return; }
        const bytes = new Uint8Array(await file.arrayBuffer()); let binary = "";
        for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
        await request(`/api/admin/assets/replace?game=${game}`, { token: auth.token, method: "PUT", body: { storagePath: managedPath, type: file.type, data: btoa(binary) } });
      }
      const fresh = await request(`/api/admin/assets?game=${game}`, { token: auth.token }); setAssets(fresh.assets); setIssues(fresh.issues || []);
      if (action === "delete") setManagedPath("");
      setNotice(action === "delete" ? "Đã xóa ảnh khỏi thư viện." : "Đã thay thế nội dung ảnh tại cùng đường dẫn.");
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? "Ảnh đang được nhân vật hoặc manifest sử dụng. Hãy bỏ gán ảnh trước khi xóa." : "Không thể hoàn tất thao tác với ảnh. Hãy tải lại thư viện để kiểm tra.");
    } finally { setUploading(false); }
  }
  async function save(event) {
    event.preventDefault(); if (!dirty || saving || loading || uploading) return;
    const body = { expectedRevision: item.revision };
    if (characterPath !== (item.imagePath || "")) body.characterAssetPath = characterPath || null;
    if (weaponPath !== (item.signatureWeapon?.imagePath || "")) body.weaponAssetPath = weaponPath || null;
    setSaving(true); setError("");
    try { await request(`/api/admin/roster-assets/${encodeURIComponent(item.id)}?game=${game}`, { token: auth.token, method: "PATCH", body }); onSaved(); }
    catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? "Hồ sơ đã thay đổi. Hãy quay lại và tải lại trước khi lưu." : "Không lưu được ảnh. Kiểm tra thư viện và thử lại."); }
    finally { setSaving(false); }
  }
  function options(kind, current) {
    const list = assets.filter((asset) => asset.kind === kind && asset.ready);
    return <><option value="">Không gán ảnh</option>{current && !list.some((asset) => asset.storagePath === current) && <option value={current}>Ảnh hiện tại · {current}</option>}{list.map((asset) => <option key={asset.storagePath} value={asset.storagePath}>{asset.storagePath.split("/").pop()}</option>)}</>;
  }
  const selectedCharacter = assets.find((asset) => asset.storagePath === characterPath && asset.kind === "character");
  const selectedWeapon = assets.find((asset) => asset.storagePath === weaponPath && asset.kind === "weapon");
  const managedAsset = assets.find((asset) => asset.storagePath === managedPath);
  const visibleAssets = assets.filter((asset) => assetFilter === "all" || (assetFilter === "empty" && !asset.ready) || (assetFilter === "unused" && asset.referenceCount === 0) || (assetFilter === "mismatch" && asset.assignedTo?.some((reference) => reference.kind !== asset.kind)));
  const missingReferences = issues.filter((issue) => issue.type === "missing-reference");
  return <div className="admin-layout"><aside className="admin-sidebar"><div className="admin-brand">Character <strong>Counter</strong></div><nav><span aria-current="page">Hình ảnh</span></nav></aside><div className="admin-workspace"><header className="admin-top"><span>Hình ảnh · {game.toUpperCase()}</span><span>{auth.user.username}</span></header><main className="admin-main"><section className="editor"><button type="button" className="admin-link" onClick={close}>← Roster</button><div className="editor-heading"><h2>{item.name}</h2><p>Chọn ảnh từ thư viện của game. Mã trang bị hiện tại được giữ nguyên.</p></div>{error && <p className="admin-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}{loading ? <p role="status">Đang tải thư viện ảnh…</p> : <form onSubmit={save}><div className="asset-blocks"><section className="asset-block"><h3>Ảnh nhân vật</h3>{selectedCharacter?.url && <img className="asset-preview" src={selectedCharacter.url} alt="Ảnh nhân vật xem trước" />}<label>Ảnh nhân vật<select disabled={saving || uploading} value={characterPath} onChange={(event) => setCharacterPath(event.target.value)}>{options("character", item.imagePath)}</select></label><UploadControl kind="character" disabled={saving || uploading} onUpload={upload} />{characterPath && !assets.some((asset) => asset.storagePath === characterPath && asset.ready) && <p className="admin-error">Đường dẫn ảnh nhân vật không có file khả dụng trong thư viện.</p>}</section><section className="asset-block"><h3>Ảnh trang bị</h3>{selectedWeapon?.url && <img className="asset-preview" src={selectedWeapon.url} alt="Ảnh trang bị xem trước" />}<label>Ảnh trang bị<select disabled={saving || uploading || !item.signatureWeapon?.slug} value={weaponPath} onChange={(event) => setWeaponPath(event.target.value)}>{options("weapon", item.signatureWeapon?.imagePath)}</select></label><UploadControl kind="weapon" disabled={saving || uploading || !item.signatureWeapon?.slug} onUpload={upload} />{weaponPath && !assets.some((asset) => asset.storagePath === weaponPath && asset.ready) && <p className="admin-error">Đường dẫn ảnh trang bị không có file khả dụng trong thư viện.</p>}{!item.signatureWeapon?.slug && <p>Nhân vật chưa có trang bị liên kết.</p>}</section></div><section className="asset-block asset-library-manager"><h3>Kiểm tra thư viện ảnh</h3><p>Ảnh trống: {issues.filter((issue) => issue.type === "empty-object").length} · Chưa gán: {issues.filter((issue) => issue.type === "unassigned").length} · Sai loại: {issues.filter((issue) => issue.type === "wrong-kind").length} · Đường dẫn mất file: {missingReferences.length}</p><div className="asset-filters" role="group" aria-label="Lọc tình trạng ảnh">{[["all", "Tất cả"], ["empty", "Ảnh trống"], ["unused", "Chưa gán"], ["mismatch", "Sai loại"]].map(([value, label]) => <button type="button" key={value} className="admin-secondary" aria-pressed={assetFilter === value} onClick={() => setAssetFilter(value)}>{label}</button>)}</div>{missingReferences.length > 0 && <div className="asset-issues"><strong>Đường dẫn được hồ sơ tham chiếu nhưng không có trong Storage</strong><ul>{missingReferences.slice(0, 12).map((issue) => <li key={issue.storagePath}><code>{issue.storagePath}</code> · {(issue.references || []).map((reference) => reference.characterName).join(", ")}</li>)}</ul>{missingReferences.length > 12 && <p>Còn {missingReferences.length - 12} tham chiếu lỗi khác.</p>}</div>}<label>Ảnh trong thư viện<select disabled={saving || uploading} value={managedPath} onChange={(event) => setManagedPath(event.target.value)}><option value="">Chọn ảnh ({visibleAssets.length})</option>{visibleAssets.map((asset) => <option key={asset.storagePath} value={asset.storagePath}>{asset.kind === "character" ? "Nhân vật" : "Trang bị"} · {asset.storagePath.split("/").pop()} · {asset.ready ? `${asset.referenceCount} tham chiếu` : "file trống"}</option>)}</select></label>{managedAsset?.url && <img className="asset-preview" src={managedAsset.url} alt="Ảnh đang quản lý" />}<label>File thay thế<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={!managedPath || saving || uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void manageAsset("replace", file); event.target.value = ""; }} /></label><button type="button" className="admin-secondary admin-destructive" disabled={!managedPath || saving || uploading} onClick={() => manageAsset("delete")}>Xóa ảnh khỏi thư viện</button></section><div className="editor-actions"><button type="button" className="admin-secondary" onClick={close} disabled={saving || uploading}>Hủy</button><button className="primary" disabled={!dirty || saving || uploading}>{saving ? "Đang lưu…" : "Lưu ảnh"}</button></div></form>}</section></main></div></div>;
}
