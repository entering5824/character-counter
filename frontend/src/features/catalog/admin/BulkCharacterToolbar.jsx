export default function BulkCharacterToolbar({ count, saving, selectionMode, allVisibleSelected, visibleCount, onAction, onClear, onSelectAll, onExit }) {
  if (!selectionMode) return null;
  return (
    <div className="cc-bulk-toolbar cc-bulk-toolbar--floating" role="toolbar" aria-label="Thao tác lựa chọn nhân vật">
      <strong>{count} đã chọn</strong>
      <button type="button" className="cc-setting-action" disabled={saving || !visibleCount} onClick={onSelectAll}>{allVisibleSelected ? "Bỏ chọn tất cả" : `Chọn ${visibleCount} kết quả`}</button>
      <button type="button" className="cc-setting-action" disabled={saving || !count} onClick={() => onAction("show")}>Hiện</button>
      <button type="button" className="cc-setting-action" disabled={saving || !count} onClick={() => onAction("hide")}>Ẩn</button>
      <button type="button" className="cc-setting-action cc-setting-action--destructive" disabled={saving || !count || count > 250} title={count > 250 ? "Xóa tối đa 250 nhân vật mỗi lần" : "Xóa an toàn các nhân vật đã chọn"} onClick={() => onAction("delete")}>Xóa</button>
      <button type="button" className="cc-setting-action" disabled={saving || !count} onClick={onClear}>Xóa lựa chọn</button>
      <button type="button" className="cc-setting-action cc-setting-action--primary" disabled={saving} onClick={onExit}>Xong</button>
    </div>
  );
}
