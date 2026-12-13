import { translate } from "../../shared/i18n/language.js";
import { useState } from "react";
import { request, ApiError } from "../../shared/management/api.js";

export default function BulkActions({ token, game, items, catalogItems, defaultEquipmentById = {}, canEditEquipment, visible, onSelectVisible, onExit, onApplied, onBusy }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [equipmentSlug, setEquipmentSlug] = useState("");
  const equipmentOptions = [...new Map((catalogItems || []).map((item) => item.signatureWeapon).filter((weapon) => weapon?.slug && weapon?.name).map((weapon) => [weapon.slug, weapon])).values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  async function apply(type) {
    if (busy || !items.length) return;
    if (items.length > 250) { setError(translate("Mỗi lần chỉ được chọn tối đa 250 nhân vật.")); return; }
    const payload = { game, action: { type }, items: items.map((item) => ({ id: item.id, expectedRevision: item.revision })) };
    setBusy(true); onBusy(true); setError("");
    try {
      const preview = await request("/api/settings/characters/bulk/preview", { token, method: "POST", body: payload });
      if (preview.summary.errors || preview.summary.conflicts || preview.summary.blocked) { setError(preview.summary.blocked ? translate("{} nhân vật đang được dùng trong bộ đếm, roster hoặc liên kết trang bị nên không thể xóa.", preview.summary.blocked) : translate("Danh sách đã thay đổi hoặc có nhân vật không hợp lệ. Hãy tải lại.")); return; }
      const names = preview.rows.map((row) => row.name).join(", ");
      const verb = type === "show" ? translate("Hiện") : type === "hide" ? translate("Ẩn") : translate("XÓA VĨNH VIỄN");
      if (!window.confirm(translate("{} {} nhân vật: {}?{}", verb, preview.summary.total, names, type === "delete" ? translate("\n\nThao tác này không thể hoàn tác.") : ""))) return;
      await request("/api/settings/characters/bulk/apply", { token, method: "POST", body: { ...payload, previewHash: preview.previewHash, confirm: true } });
      onApplied();
    } catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? translate("Danh sách đã thay đổi. Hãy tải lại trước khi thử lại.") : translate("Không áp dụng được thay đổi. Hãy tải lại và kiểm tra kết quả.")); }
    finally { setBusy(false); onBusy(false); }
  }
  async function applyEquipment(mode) {
    if (busy || !items.length || items.length > 250) return;
    const selectedEquipment = equipmentOptions.find((weapon) => weapon.slug === equipmentSlug);
    if (mode === "assign" && !selectedEquipment) { setError(translate("Hãy chọn trang bị cần liên kết.")); return; }
    const payload = { game, action: { type: "equipment", mode, ...(selectedEquipment ? { equipment: { slug: selectedEquipment.slug, name: selectedEquipment.name } } : {}) }, items: items.map((item) => ({ id: item.id, expectedRevision: item.revision, ...(mode === "restore" ? { equipment: defaultEquipmentById[item.id] ?? null } : {}) })) };
    setBusy(true); onBusy(true); setError("");
    try {
      const preview = await request("/api/admin/equipment-links/bulk/preview", { token, method: "POST", body: payload });
      if (preview.summary.errors || preview.summary.conflicts) { setError(translate("Danh sách đã thay đổi hoặc có nhân vật không hợp lệ. Hãy tải lại.")); return; }
      const names = preview.rows.map((row) => row.name).join(", ");
      const description = mode === "clear" ? translate("Bỏ liên kết trang bị khỏi") : mode === "restore" ? translate("Khôi phục liên kết trang bị ban đầu cho") : translate("Gán {} cho", selectedEquipment.name);
      if (!window.confirm(translate("{} {} nhân vật: {}?", description, preview.summary.total, names))) return;
      await request("/api/admin/equipment-links/bulk/apply", { token, method: "POST", body: { ...payload, previewHash: preview.previewHash, confirm: true } });
      onApplied();
    } catch (failure) { setError(failure instanceof ApiError && failure.status === 409 ? translate("Danh sách đã thay đổi. Hãy tải lại trước khi thử lại.") : translate("Không áp dụng được liên kết trang bị. Hãy tải lại và kiểm tra kết quả.")); }
    finally { setBusy(false); onBusy(false); }
  }
  return <div className="bulk-bar" role="region" aria-label={translate("Thao tác hàng loạt")}><div><strong>{translate("Đã chọn")} {items.length}</strong>{error && <span className="bulk-error" role="alert">{error}</span>}</div><div><button className="admin-secondary" disabled={busy || !visible.length} onClick={onSelectVisible}>{translate("Chọn kết quả hiển thị")}</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => apply("show")}>{translate("Hiện")}</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => apply("hide")}>{translate("Ẩn")}</button><button className="admin-secondary admin-destructive" disabled={busy || !items.length} onClick={() => apply("delete")}>{translate("Xóa")}</button>{canEditEquipment && <><label>{translate("Gán trang bị")}<select aria-label={translate("Trang bị hàng loạt")} value={equipmentSlug} disabled={busy} onChange={(event) => setEquipmentSlug(event.target.value)}><option value="">{translate("Chọn trang bị…")}</option>{equipmentOptions.map((weapon) => <option key={weapon.slug} value={weapon.slug}>{weapon.name}</option>)}</select></label><button className="admin-secondary" disabled={busy || !items.length || !equipmentSlug} onClick={() => applyEquipment("assign")}>{translate("Gán trang bị")}</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => applyEquipment("restore")}>{translate("Mặc định")}</button><button className="admin-secondary" disabled={busy || !items.length} onClick={() => applyEquipment("clear")}>{translate("Bỏ liên kết")}</button></>}<button className="admin-secondary" disabled={busy} onClick={onExit}>{translate("Thoát")}</button></div></div>;
}
