import { useState } from "react";
import CachedImage from "../../shared/components/CachedImage.jsx";
import { ASSET_USAGE, assetUsage, filterLibrary } from "./asset-library.js";
import "./AssetLibraryPicker.css";

export default function AssetLibraryPicker({ assets, kind, value, onChange, label, disabled = false, newPaths = [] }) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("used");
  const [limit, setLimit] = useState(24);
  const selected = assets.find((asset) => asset.storagePath === value && asset.kind === kind);
  const visible = filterLibrary(assets, { kind, query, scope, newPaths });
  const scopes = [["used", "Đang dùng"], ["new", "Mới tải"], ["source", "Nguồn nhập"], ["unused", "Chưa dùng"], ["all", "Tất cả"]];
  return <section className="asset-picker" aria-label={label}>
    <div className="asset-picker-heading"><strong>{label}</strong><button type="button" disabled={disabled || !value} onClick={() => onChange("")}>Bỏ chọn ảnh</button></div>
    {value && <div className="asset-picker-current"><CachedImage src={selected?.url} alt="Ảnh đang chọn" fallbackLabel="Ảnh đã chọn" /><span><strong>Ảnh đang chọn</strong><small title={value}>{value.split("/").pop()}</small><small>{selected ? ASSET_USAGE[assetUsage(selected)] : "Đang giữ đường dẫn hiện tại"}</small></span></div>}
    <label>Tìm trong {label.toLocaleLowerCase()}<input disabled={disabled} value={query} placeholder="Tên file hoặc tên nhân vật…" onChange={(event) => { setQuery(event.target.value); setLimit(24); }} /></label>
    <div className="asset-picker-scopes" role="group" aria-label={`Lọc ${label.toLocaleLowerCase()}`}>{scopes.map(([id, text]) => <button type="button" key={id} disabled={disabled} aria-pressed={scope === id} onClick={() => { setScope(id); setLimit(24); }}>{text}<span>{filterLibrary(assets, { kind, scope: id, newPaths }).length}</span></button>)}</div>
    <p className="asset-picker-note">Ảnh nguồn được giữ để nhập dữ liệu. “Chưa dùng” chỉ gồm ảnh đã đối chiếu cả hồ sơ và manifest.</p>
    <div className="asset-picker-grid">{visible.slice(0, limit).map((asset) => <button type="button" key={asset.storagePath} disabled={disabled} aria-pressed={value === asset.storagePath} title={asset.storagePath} aria-label={`Chọn ảnh ${asset.storagePath.split("/").pop()}`} onClick={() => onChange(asset.storagePath)}><CachedImage src={asset.url} alt="" fallbackLabel={asset.filename || "Ảnh"} /><strong>{asset.storagePath.split("/").pop()}</strong><small>{ASSET_USAGE[assetUsage(asset)]}{asset.referenceCount > 0 ? ` · ${asset.referenceCount} hồ sơ` : ""}</small></button>)}</div>
    {!visible.length && <p className="asset-picker-empty">Không có ảnh phù hợp trong nhóm này. Chọn Tất cả để xem thêm.</p>}
    {visible.length > limit && <button className="admin-secondary" type="button" disabled={disabled} onClick={() => setLimit((current) => current + 24)}>Xem thêm ({visible.length - limit})</button>}
  </section>;
}
