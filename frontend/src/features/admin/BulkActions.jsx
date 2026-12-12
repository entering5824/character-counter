import { useState } from "react";
import { request, ApiError } from "../../shared/management/api.js";

export default function BulkActions({ token, game, items, catalogItems, defaultEquipmentById = {}, canEditEquipment, visible, onSelectVisible, onExit, onApplied, onBusy }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [equipmentSlug, setEquipmentSlug] = useState("");
  const equipmentOptions = [...new Map((catalogItems || []).map((item) => item.signatureWeapon).filter((weapon) => weapon?.slug && weapon?.name).map((weapon) => [weapon.slug, weapon])).values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  async function apply(type) {
    if (busy || !items.length) return;
    if (items.length > 250) { setError("Mỗi lần chỉ được chọn tối đa 250 nhân vật."); return; }
    const payload = { game, action: { type }, items: items.map((item) => ({ id: item.id, expectedRevision: item.revision })) };
    setBusy(true); onBusy(true); setError("");
    try {
      const preview = await request("/api/settings/characters/bulk/preview", { token, method: "POST", body: payload });
      if (preview.summary.errors || preview.summary.conflicts || preview.summary.blocked) { setError(preview.summary.blocked ? `${preview.summary.blocked} nhân vật đang được dùng trong bộ đếm, roster hoặc liên kết trang bị nên không thể xóa.` : "Danh sách đã thay đổi hoặc có nhân vật không hợp lệ. Hãy tải lại."); return; }
      const names = preview.rows.map((row) => row.name).join(", ");
      const verb = type === "show" ? "Hiện" : type === "hide" ? "Ẩn" : "XÓA VĨNH VIỄN";
      if (!window.confirm(`${verb} ${preview.summary.total} nhân vật: ${names}?${type === "delete" ? "\n\nThao tác này không thể hoàn tác." : ""}`)) return;
      await request("/api/settings/characters/bulk/apply", { token, method: "POST", body: { ...payload, previewHash: preview.previewHash, confirm: true } });
      onApplied();
    } catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? "Danh sách đã thay đổi. Hãy tải lại trước khi thử lại." : "Không áp dụng được thay đổi. Hãy tải lại và kiểm tra kết quả."); }
    finally { setBusy(false); onBusy(false); }
  }
  async function applyEquipment(mode) {
    if (busy || !items.length || items.length > 250) return;
    const selectedEquipment = equipmentOptions.find((weapon) => weapon.slug === equipmentSlug);
    if (mode === "assign" && !selectedEquipment) { setError("Hãy chọn trang bị cần liên kết."); return; }
    const payload = { game, action: { type: "equipment", mode, ...(selectedEquipment ? { equipment: { slug: selectedEquipment.slug, name: selectedEquipment.name } } : {}) }, items: items.map((item) => ({ id: item.id, expectedRevision: item.revision, ...(mode === "restore" ? { equipment: defaultEquipmentById[item.id] ?? null } : {}) })) };
    setBusy(true); onBusy(true); setError("");
    try {
      const preview = await request("/api/admin/equipment-links/bulk/preview", { token, method: "POST", body: payload });
      if (preview.summary.errors || preview.summary.conflicts) { setError("Danh sách đã thay đổi hoặc có nhân vật không hợp lệ. Hãy tải lại."); return; }
      const names = preview.rows.map((row) => row.name).join(", ");
      const description = mode === "clear" ? "Bỏ liên kết trang bị khỏi" : mode === "restore" ? "Khôi phục liên kết trang bị ban đầu cho" : `Gán ${selectedEquipment.name} cho`;
      if (!window.confirm(`${description} ${preview.summary.total} nhân vật: ${names}?`)) return;
      await request("/api/admin/equipment-links/bulk/apply", { token, method: "POST", body: { ...payload, previewHash: preview.previewHash, confirm: true } });
      onApplied();
    } catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? "Danh sách đã thay đổi. Hãy tải lại trước khi thử lại." : "Không áp dụng được liên kết trang bị. Hãy tải lại và kiểm tra kết quả."); }
    finally { setBusy(false); onBusy(false); }
  }
  return <div className="bulk-bar" role="region" aria-label="Thao tác hàng loạt"><div><strong>Đã chọn {items.length}</strong>{error && <span className="bulk-error" role="alert">{error}</span>}</div><div><button className="admin-secondary" disabled={busy || !visible.length} onClick={onSelectVisible}>Chọn kết quả hiển thị</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => apply("show")}>Hiện</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => apply("hide")}>Ẩn</button><button className="admin-secondary admin-destructive" disabled={busy || !items.length} onClick={() => apply("delete")}>Xóa</button>{canEditEquipment && <><label>Gán trang bị<select aria-label="Trang bị hàng loạt" value={equipmentSlug} disabled={busy} onChange={(event) => setEquipmentSlug(event.target.value)}><option value="">Chọn trang bị…</option>{equipmentOptions.map((weapon) => <option key={weapon.slug} value={weapon.slug}>{weapon.name}</option>)}</select></label><button className="admin-secondary" disabled={busy || !items.length || !equipmentSlug} onClick={() => applyEquipment("assign")}>Gán trang bị</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => applyEquipment("restore")}>Mặc định</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => applyEquipment("clear")}>Bỏ liên kết</button></>}<button className="admin-secondary" disabled={busy} onClick={onExit}>Thoát</button></div></div>;
}
