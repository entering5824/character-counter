import { useState } from "react";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";

function CharacterCard({ item, index, total, saving, canReorder, canMoveBefore, canMoveAfter, selected, imageIssue, imageFallback, onImageError, onImageLoad, onToggleSelected, onEdit, onProfile, onMove, onDropReorder, onStatus, onSwitchPool, onDelete }) {
  const [dragging, setDragging] = useState(false);
  return (
    <article
      className={["cc-admin-character-card", item.isActive ? "" : "is-hidden", selected ? "is-selected" : "", dragging ? "is-dragging" : ""].filter(Boolean).join(" ")}
      onDragOver={(event) => { if (canReorder) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }}
      onDrop={(event) => { event.preventDefault(); const sourceId = event.dataTransfer.getData("text/character-id"); if (sourceId && sourceId !== item.id) onDropReorder(sourceId, item.id); }}
    >
      <div className="cc-admin-character-card__topline">
        <button
          type="button"
          className="cc-admin-character-card__handle"
          draggable={canReorder && !saving}
          aria-label={`Sắp xếp ${item.name}. Dùng phím mũi tên lên hoặc xuống.`}
          disabled={!canReorder || saving}
          onDragStart={(event) => { setDragging(true); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/character-id", item.id); }}
          onDragEnd={() => setDragging(false)}
          onKeyDown={(event) => { if (event.key === "ArrowUp") { event.preventDefault(); onMove(item, -1); } else if (event.key === "ArrowDown") { event.preventDefault(); onMove(item, 1); } }}
          title={canReorder ? "Kéo thả hoặc dùng phím mũi tên lên/xuống" : "Tắt tìm kiếm và chọn trạng thái đang hoạt động để sắp xếp"}
        >⠿</button>
        <span className={`cc-admin-character-card__status${item.isActive ? " is-active" : ""}`}>{item.isActive ? "Đang hoạt động" : "Đang ẩn"}</span>
        <label className="cc-admin-character-card__select" title={`Chọn ${item.name}`}>
          <input type="checkbox" checked={Boolean(selected)} onChange={(event) => onToggleSelected?.(item, event.target.checked)} disabled={saving} aria-label={`Chọn ${item.name}`} />
        </label>
      </div>

      <div className="cc-admin-character-card__identity">
        <CharacterImage key={`${item.id}:${item.image || "missing"}`} src={item.image} game={item.game} slug={item.slug} alt={item.name} className={imageFallback ? "is-image-fallback" : ""} loading="lazy" onError={() => onImageError(item.id)} onLoad={(event) => { if (event.currentTarget.dataset.fallbackApplied !== "1") onImageLoad(item.id); }} />
        <div className="cc-admin-character-card__copy">
          <h3 title={item.name}>{item.name}</h3>
          <p title={item.slug}>{item.slug}</p>
          <span>{item.poolType === "standard" ? "Standard" : "Limited"} <i aria-hidden="true">·</i> #{item.sortOrder}</span>
        </div>
      </div>

      {imageIssue ? <div className="cc-admin-character-card__image-warning" role="note"><span aria-hidden="true">!</span><span>{imageFallback ? "Ảnh không khả dụng · đang hiển thị ảnh thay thế" : "Asset ảnh được đánh dấu thiếu hoặc chưa sẵn sàng"}</span></div> : null}

      <p className="cc-admin-character-card__equipment" title={item.equipmentId || "Chưa có trang bị"}>Trang bị <strong>{item.equipmentId || "Chưa liên kết"}</strong></p>

      <div className="cc-admin-character-card__actions" aria-label={`Thao tác ${item.name}`}>
        <button type="button" onClick={() => onEdit(item)} disabled={saving}>Sửa</button>
        <button type="button" onClick={() => onProfile?.(item)} disabled={saving}>Hồ sơ</button>
        <button type="button" aria-label={`Đưa ${item.name} lên`} title="Lên" onClick={() => onMove(item, -1)} disabled={saving || !canReorder || (index === 0 && !canMoveBefore)}>↑</button>
        <button type="button" aria-label={`Đưa ${item.name} xuống`} title="Xuống" onClick={() => onMove(item, 1)} disabled={saving || !canReorder || (index === total - 1 && !canMoveAfter)}>↓</button>
        <button type="button" onClick={() => onStatus(item, item.isActive ? "hide" : "show")} disabled={saving}>{item.isActive ? "Ẩn" : "Hiện"}</button>
        <button type="button" onClick={() => onSwitchPool(item)} disabled={saving}>Đổi nhóm</button>
        <button type="button" className="is-danger" onClick={() => onDelete(item)} disabled={saving}>Xóa</button>
      </div>
    </article>
  );
}

export default function CompactCharacterCardGrid(props) {
  const { items } = props;
  return (
    <div className={`cc-character-card-grid${props.selectionMode ? " is-selection-mode" : ""}`} role="list" aria-label="Danh sách nhân vật">
      {items.map((item, index) => {
        const imageFallback = !item.image || props.brokenImageIds?.has(item.id);
        const imageIssue = imageFallback || item.issues?.character === true;
        return <div key={item.id} role="listitem"><CharacterCard {...props} item={item} index={index} total={items.length} saving={Boolean(props.saving || props.savingIds?.has(item.id))} selected={props.selectedIds?.has(item.id)} imageIssue={imageIssue} imageFallback={imageFallback} /></div>;
      })}
    </div>
  );
}
