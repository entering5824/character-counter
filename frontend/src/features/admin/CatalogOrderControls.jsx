import { translate } from "../../shared/i18n/language.js";
import { useMemo, useState } from "react";
import { ApiError, request } from "../../shared/management/api.js";
import { saveCharacter } from "./catalog-api.js";
import { isManagedCharacter } from "./roster-order.js";

export default function CatalogOrderControls({ items, game, token, disabled, poolFilter, onSaved }) {
  const [itemId, setItemId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeItems = useMemo(() => items.filter((item) => item.active && (poolFilter === "all" || item.pool === poolFilter)), [items, poolFilter]);
  const selectable = activeItems.filter(isManagedCharacter);
  const selected = selectable.find((item) => item.id === itemId) || selectable[0] || null;
  const siblings = selected ? activeItems.filter((item) => item.pool === selected.pool).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "vi")) : [];
  const visibleSiblings = siblings.filter(isManagedCharacter);
  const index = selected ? visibleSiblings.findIndex((item) => item.id === selected.id) : -1;

  async function move(delta) {
    if (!selected || busy || disabled || index < 0) return;
    const target = index + delta;
    if (target < 0 || target >= visibleSiblings.length) return;
    const next = [...siblings];
    const from = next.findIndex((item) => item.id === visibleSiblings[index].id);
    const to = next.findIndex((item) => item.id === visibleSiblings[target].id);
    [next[from], next[to]] = [next[to], next[from]];
    const orders = siblings.map((item) => item.order);
    setBusy(true); setError("");
    try {
      await request("/api/settings/characters/reorder", { token, method: "PATCH", body: { game, poolType: selected.pool, items: next.map((item, position) => ({ id: item.id, expectedRevision: item.revision, order: orders[position] })) } });
      onSaved();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? translate("Danh mục đã thay đổi đồng thời. Tải lại trước khi sắp xếp tiếp.") : translate("Không sắp xếp được danh mục. Hãy tải lại rồi thử lại."));
    } finally { setBusy(false); }
  }

  async function switchPool() {
    if (!selected || busy || disabled) return;
    setBusy(true); setError("");
    try {
      await saveCharacter(token, selected, { pool: selected.pool === "limited" ? "standard" : "limited", expectedRevision: selected.revision });
      onSaved();
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 409 ? translate("Hồ sơ đã thay đổi đồng thời. Tải lại trước khi thử lại.") : translate("Không chuyển được nhóm nhân vật."));
    } finally { setBusy(false); }
  }

  return <section className="catalog-order-controls" aria-label={translate("Sắp xếp và phân nhóm nhân vật")}>
    <label>{translate("Nhân vật")}<select value={selected?.id || ""} disabled={disabled || busy || !selectable.length} onChange={(event) => setItemId(event.target.value)}><option value="">{translate("Chọn nhân vật…")}</option>{selectable.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.pool === "standard" ? "Standard" : item.pool === "limited" ? "Limited" : item.pool}</option>)}</select></label>
    <span>{selected ? translate("Nhóm {} · thứ tự {}", selected.pool, selected.order) : translate("Chọn hồ sơ để sắp xếp hoặc chuyển nhóm.")}</span>
    <button className="admin-secondary" disabled={disabled || busy || index <= 0} onClick={() => move(-1)}>{translate("↑ Lên")}</button>
    <button className="admin-secondary" disabled={disabled || busy || index < 0 || index >= visibleSiblings.length - 1} onClick={() => move(1)}>{translate("↓ Xuống")}</button>
    <button className="admin-secondary" disabled={disabled || busy || !selected || !["limited", "standard"].includes(selected.pool)} onClick={switchPool}>{translate("Đổi nhóm")}</button>
    {error && <span className="admin-error" role="alert">{error}</span>}
    {(disabled || poolFilter === "all") && <span className="catalog-order-hint">{translate("Để sắp xếp, chọn một nhóm, trạng thái đang hoạt động, không tìm kiếm và thoát chế độ chọn nhiều.")}</span>}
  </section>;
}
