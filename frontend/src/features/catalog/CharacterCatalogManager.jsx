import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@astryxdesign/core/Toast";
import {
  createSettingsCharacter,
  deleteSettingsCharacter,
  applyCharacterBulk,
  fetchAllSettingsCharacters,
  previewCharacterBulk,
  reorderSettingsCharacters,
  updateSettingsCharacter,
  updateSettingsCharacterStatus,
} from "@/shared/api/catalogApi.js";
import { notifyCharacterCatalogChanged } from "./useCharacterCatalog.js";
import ConfirmDialog from "@/shared/components/ConfirmDialog.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import CharacterCatalogDrawer from "./admin/CharacterCatalogDrawer.jsx";
import BulkCharacterToolbar from "./admin/BulkCharacterToolbar.jsx";
import CharacterImportDialog from "./admin/CharacterImportDialog.jsx";
import CompactCharacterCardGrid from "./admin/CompactCharacterCardGrid.jsx";

const POOL_TYPES = ["limited", "standard"];
const STATUS_FILTERS = [
  ["all", "Tất cả"],
  ["active", "Đang hoạt động"],
  ["hidden", "Đang ẩn"],
];
function CatalogSkeleton() {
  return (
    <div className="cc-admin-skeleton-list" aria-label="Đang tải danh mục" role="status" aria-live="polite">
      {Array.from({ length: 6 }, (_, index) => <div className="cc-admin-skeleton-row" key={index}><span /><span /><span /><span /></div>)}
    </div>
  );
}

function normalizePool(value) {
  return POOL_TYPES.includes(value) ? value : "limited";
}

function normalizeStatus(value) {
  return STATUS_FILTERS.some(([id]) => id === value) ? value : "all";
}

function describeDeleteBlocker(row, items) {
  const item = items.find((entry) => entry.id === row.id);
  const reasons = [];
  if (row.references?.scoreCounters) reasons.push(`được dùng trong ${row.references.scoreCounters} bộ đếm`);
  if (row.references?.roster) reasons.push("đang có trong roster Home/OBS");
  if (row.references?.equipmentMapping) reasons.push("còn liên kết trang bị");
  if (row.conflict) reasons.push("đã thay đổi kể từ khi tải danh sách");
  if (!row.ok) reasons.push("không còn tồn tại hoặc thuộc game khác");
  return `${item?.name || row.id}: ${reasons.join(", ") || "cần kiểm tra lại"}`;
}

function describeDeleteReferences(references) {
  const reasons = [];
  if (references?.scoreCounters) reasons.push(`${references.scoreCounters} bộ đếm`);
  if (references?.roster) reasons.push("roster Home/OBS");
  if (references?.equipmentMapping) reasons.push("liên kết trang bị");
  return reasons.join(", ");
}

export default function CharacterCatalogManager({ gameId }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const poolType = normalizePool(searchParams.get("pool"));
  const status = normalizeStatus(searchParams.get("status"));
  const imageFilter = searchParams.get("image") === "broken" ? "broken" : "all";
  const urlQuery = searchParams.get("q") || "";
  const [searchInput, setSearchInput] = useState(urlQuery);
  const searchTimerRef = useRef(null);
  const requestSequenceRef = useRef(0);
  const [items, setItems] = useState([]);
  const [brokenImageIds, setBrokenImageIds] = useState(() => new Set());
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingIds, setSavingIds] = useState(() => new Set());
  const [saveMessage, setSaveMessage] = useState("");
  const [error, setError] = useState(null);
  const [drawerItem, setDrawerItem] = useState(undefined);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const previousGameRef = useRef(gameId);

  const reportImageError = useCallback((id) => {
    setBrokenImageIds((current) => current.has(id) ? current : new Set(current).add(id));
  }, []);
  const reportImageLoad = useCallback((id) => {
    setBrokenImageIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);
  const hasImageIssue = useCallback((item) => !item.image || item.issues?.character === true || brokenImageIds.has(item.id), [brokenImageIds]);
  const imageIssueCount = useMemo(() => items.filter(hasImageIssue).length, [hasImageIssue, items]);
  const visibleItems = useMemo(() => imageFilter === "broken" ? items.filter(hasImageIssue) : items, [hasImageIssue, imageFilter, items]);

  const updateParams = useCallback((patch, { replace = false, resetCursor = true } = {}) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(patch)) {
        if (value == null || value === "") next.delete(key);
        else next.set(key, String(value));
      }
      if (resetCursor) {
        next.delete("cursor");
        next.delete("direction");
      }
      return next;
    }, { replace });
  }, [setSearchParams]);

  useEffect(() => {
    clearTimeout(searchTimerRef.current);
    setSearchInput(urlQuery);
  }, [urlQuery]);

  useEffect(() => () => clearTimeout(searchTimerRef.current), []);

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearchInput(value);
    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      updateParams({ q: value }, { replace: true });
    }, 300);
  };

  useEffect(() => {
    if (searchParams.has("cursor") || searchParams.has("direction")) updateParams({}, { replace: true });
  }, [searchParams, updateParams]);

  useEffect(() => {
    if (previousGameRef.current === gameId) return;
    previousGameRef.current = gameId;
    setDrawerOpen(false);
    setDrawerItem(undefined);
    updateParams({ q: "", pool: "limited", status: "all" }, { replace: true });
  }, [gameId, updateParams]);

  const load = useCallback(async ({ background = false } = {}) => {
    const request = ++requestSequenceRef.current;
    if (!background) setLoading(true);
    setError(null);
    try {
      const payload = await fetchAllSettingsCharacters({
        game: gameId,
        poolType,
        status,
        q: urlQuery,
      });
      if (request !== requestSequenceRef.current) return;
      setItems(payload.items ?? []);
      setTotal(Number(payload.total ?? 0));
      setSelectedIds(new Set());
    } catch (nextError) {
      if (request === requestSequenceRef.current) setError(nextError);
    } finally {
      if (request === requestSequenceRef.current) setLoading(false);
    }
  }, [gameId, poolType, status, urlQuery]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [gameId, imageFilter, poolType, status, urlQuery]);

  useEffect(() => {
    load();
    return () => { requestSequenceRef.current += 1; };
  }, [load]);

  const saveCharacter = async (form, setFieldErrors) => {
    setSaving(true);
    setSaveMessage("");
    try {
      const payload = {
        game: form.game,
        name: form.name,
        slug: form.slug,
        aliases: form.aliases,
        pool: form.poolType,
        element: form.element || null,
        equipment: form.equipmentId
          ? { slug: form.equipmentId, name: form.equipmentId.replace(/-/g, " "), relation: "signature" }
          : null,
        rarity: form.rarity === "" ? null : Number(form.rarity),
        order: Number(form.sortOrder),
        active: form.isActive,
        expectedRevision: form.id ? Number(form.revision ?? 0) : undefined,
        ...(form.id && form.characterAssetPath && form.characterAssetPath.trim() !== drawerItem?.characterAsset?.storagePath ? { characterAssetPath: form.characterAssetPath.trim() } : {}),
      };
      if (form.id) await updateSettingsCharacter(form.id, payload);
      else await createSettingsCharacter(payload);
      toast({ body: form.id ? "Đã cập nhật nhân vật." : "Đã thêm nhân vật.", uniqueID: "character-catalog-save" });
      setSaveMessage(form.id ? "Đã cập nhật nhân vật." : "Đã thêm nhân vật.");
      setDrawerOpen(false);
      setDrawerItem(undefined);
      notifyCharacterCatalogChanged(gameId);
      await load({ background: true });
    } catch (nextError) {
      setSaveMessage(nextError.message || "Không thể lưu nhân vật.");
      toast({ body: nextError.message || "Không thể lưu nhân vật.", type: "error", uniqueID: "character-catalog-save" });
      if (nextError.status === 409) {
        const latest = nextError.payload?.item;
        setFieldErrors({
          form: latest
            ? `Dữ liệu đã đổi ở nơi khác lúc ${new Date(latest.updatedAt).toLocaleString("vi-VN")}. Đóng drawer và mở lại để tải bản mới.`
            : nextError.message,
        });
      } else {
        setFieldErrors({ form: nextError.message || "Không thể lưu nhân vật." });
      }
    } finally {
      setSaving(false);
    }
  };

  const statusAction = async (item, action) => {
    setSavingIds((current) => new Set(current).add(item.id));
    try {
      await updateSettingsCharacterStatus(item.id, { isActive: action === "show", expectedRevision: item.revision });
      toast({ body: "Đã cập nhật trạng thái nhân vật.", uniqueID: "character-catalog-status" });
      notifyCharacterCatalogChanged(gameId);
      await load({ background: true });
    } catch (nextError) {
      toast({ body: nextError.message || "Không thể cập nhật trạng thái.", type: "error", uniqueID: "character-catalog-status" });
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const switchPool = async (item) => {
    const nextPool = item.poolType === "limited" ? "standard" : "limited";
    setSavingIds((current) => new Set(current).add(item.id));
    try {
      await updateSettingsCharacter(item.id, { poolType: nextPool, expectedRevision: item.revision });
      toast({ body: `Đã chuyển ${item.name} sang ${nextPool === "limited" ? "giới hạn" : "thường"}.`, uniqueID: "character-catalog-pool" });
      notifyCharacterCatalogChanged(gameId);
      await load({ background: true });
    } catch (nextError) {
      toast({ body: nextError.message || "Không thể chuyển nhóm.", type: "error", uniqueID: "character-catalog-pool" });
    } finally {
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const canReorder = status === "active" && !urlQuery && imageFilter === "all";
  const allVisibleSelected = visibleItems.length > 0 && visibleItems.every((item) => selectedIds.has(item.id));
  const toggleVisibleSelection = () => setSelectedIds(allVisibleSelected ? new Set() : new Set(visibleItems.map((item) => item.id)));
  const toggleSelectionMode = () => {
    if (selectionMode) setSelectedIds(new Set());
    setSelectionMode((current) => !current);
  };

  const persistReorderEntries = async (entries, optimisticItems = []) => {
    if (saving || !entries.length) return;
    setSaving(true);
    if (optimisticItems.length) {
      const optimisticById = new Map(optimisticItems.map((entry) => [entry.id, entry]));
      setItems((current) => current.map((entry) => optimisticById.get(entry.id) || entry));
    }
    try {
      await reorderSettingsCharacters({
        game: gameId,
        poolType,
        items: entries.map((entry) => ({ id: entry.id, sortOrder: Number(entry.sortOrder ?? entry.order ?? 0) })),
      });
      toast({ body: "Đã sắp xếp lại danh sách.", uniqueID: "character-catalog-reorder" });
      notifyCharacterCatalogChanged(gameId);
      await load({ background: true });
    } catch (nextError) {
      toast({ body: nextError.message || "Không thể sắp xếp.", type: "error", uniqueID: "character-catalog-reorder" });
      await load({ background: true });
    } finally {
      setSaving(false);
    }
  };

  const persistReorderedItems = async (orderedItems) => {
    if (saving || orderedItems.length !== items.length) return;
    const availableOrders = items.map((entry) => Number(entry.sortOrder ?? 0)).sort((a, b) => a - b);
    const optimistic = orderedItems.map((entry, index) => ({ ...entry, sortOrder: availableOrders[index] }));
    const changed = optimistic.filter((entry, index) => entry.sortOrder !== orderedItems[index].sortOrder);
    if (!changed.length) return;
    await persistReorderEntries(changed, optimistic);
  };

  const move = async (item, delta) => {
    if (!canReorder) return;
    const index = items.findIndex((entry) => entry.id === item.id);
    const targetIndex = index + delta;
    if (index < 0 || targetIndex < 0 || targetIndex >= items.length) return;
    const ordered = [...items];
    const [moved] = ordered.splice(index, 1);
    ordered.splice(targetIndex, 0, moved);
    await persistReorderedItems(ordered);
  };

  const dropReorder = async (sourceId, targetId) => {
    if (!canReorder) return;
    const sourceIndex = items.findIndex((entry) => entry.id === sourceId);
    const targetIndex = items.findIndex((entry) => entry.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const ordered = [...items];
    const [moved] = ordered.splice(sourceIndex, 1);
    ordered.splice(targetIndex, 0, moved);
    await persistReorderedItems(ordered);
  };

  const hardDelete = async () => {
    const item = confirm?.item;
    if (!item) return;
    setSaving(true);
    try {
      await deleteSettingsCharacter(item.id);
      toast({ body: `Đã xóa vĩnh viễn ${item.name}.`, uniqueID: "character-catalog-delete" });
      setConfirm(null);
      notifyCharacterCatalogChanged(gameId);
      await load();
    } catch (nextError) {
      const references = nextError.payload?.details?.references;
      const referenceText = describeDeleteReferences(references);
      toast({ body: referenceText ? `Chưa xóa ${item.name}: vẫn còn tham chiếu trong ${referenceText}. Gỡ liên kết hoặc ẩn nhân vật trước.` : nextError.message || "Không thể xóa vĩnh viễn. Hãy lưu trữ hoặc ẩn.", type: "error", uniqueID: "character-catalog-delete" });
    } finally {
      setSaving(false);
    }
  };

  const toggleSelected = (item, selected) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (selected) next.add(item.id);
      else next.delete(item.id);
      return next;
    });
  };

  const requestBulkAction = async (type) => {
    const selectedItems = visibleItems.filter((item) => selectedIds.has(item.id));
    if (!selectedItems.length) return;
    if (type !== "delete") {
      setBulkConfirm({ type, items: selectedItems });
      return;
    }
    if (selectedItems.length > 250) {
      toast({ body: "Xóa tối đa 250 nhân vật mỗi lần. Hãy giảm số mục đã chọn.", type: "error", uniqueID: "character-bulk-delete-limit" });
      return;
    }
    setSaving(true);
    try {
      const payload = { game: gameId, action: { type: "delete" }, items: selectedItems.map((item) => ({ id: item.id, expectedRevision: item.revision })) };
      const preview = await previewCharacterBulk(payload);
      setBulkConfirm({ type, items: selectedItems, preview });
    } catch (nextError) {
      toast({ body: nextError.message || "Không thể kiểm tra an toàn trước khi xóa.", type: "error", uniqueID: "character-bulk-delete-preview" });
    } finally {
      setSaving(false);
    }
  };

  const runBulkAction = async (type, selectedItems, approvedPreview = null) => {
    if (!selectedItems?.length) return;
    const payload = {
      game: gameId,
      action: { type },
      items: selectedItems.map((item) => ({ id: item.id, expectedRevision: item.revision })),
    };
    setSaving(true);
    try {
      const preview = approvedPreview || await previewCharacterBulk(payload);
      if (preview.summary?.conflicts || preview.summary?.errors || (type === "delete" && preview.summary?.blocked)) {
        toast({ body: "Thao tác hàng loạt có xung đột. Hãy tải lại danh sách.", type: "error", uniqueID: "character-bulk" });
        await load();
        return;
      }
      const result = await applyCharacterBulk({ ...payload, operationId: `bulk-${Date.now()}-${Math.random().toString(16).slice(2)}`, confirm: true });
      toast({ body: type === "delete" ? `Đã xóa an toàn ${result.deleted} nhân vật.` : "Đã cập nhật hàng loạt.", uniqueID: "character-bulk" });
      setSelectedIds(new Set());
      notifyCharacterCatalogChanged(gameId);
      await load();
    } catch (nextError) {
      const conflictSummary = nextError.payload?.details?.summary;
      const deletedCount = nextError.payload?.details?.deleted;
      const references = nextError.payload?.details?.references;
      const referenceText = describeDeleteReferences(references);
      const message = type === "delete" && Number.isInteger(deletedCount) && deletedCount > 0
        ? `Đã xóa ${deletedCount} nhân vật trước khi dữ liệu thay đổi. Các mục còn lại được giữ nguyên; hãy tải lại danh sách.`
        : type === "delete" && referenceText
        ? `Chưa hoàn tất xóa: vẫn còn tham chiếu trong ${referenceText}. Không tiếp tục và tải lại danh sách trước khi thử lại.`
        : type === "delete" && (conflictSummary?.blocked || conflictSummary?.conflicts || conflictSummary?.errors)
          ? "Dữ liệu hoặc tham chiếu đã thay đổi sau phần xem trước. Chưa xóa mục nào; hãy tải lại rồi thử lại."
        : nextError.message || "Không thể chạy thao tác hàng loạt.";
      toast({ body: message, type: "error", uniqueID: "character-bulk" });
      if (type === "delete") await load();
    } finally {
      setSaving(false);
    }
  };

  const filterDescription = useMemo(() => {
    const parts = [poolType === "limited" ? "Limited" : "Standard", STATUS_FILTERS.find(([id]) => id === status)?.[1]];
    if (urlQuery) parts.push(`“${urlQuery}”`);
    if (imageFilter === "broken") parts.push(`Ảnh lỗi: ${imageIssueCount}`);
    return parts.filter(Boolean).join(" · ");
  }, [imageFilter, imageIssueCount, poolType, status, urlQuery]);

  const deletionPreview = bulkConfirm?.type === "delete" ? bulkConfirm.preview : null;
  const deletionBlocked = Boolean(deletionPreview?.summary?.blocked || deletionPreview?.summary?.conflicts || deletionPreview?.summary?.errors);
  const deletionBlockerRows = (deletionPreview?.rows || []).filter((row) => row.blocked || row.conflict || !row.ok);
  const deletionBlockerText = deletionBlockerRows.slice(0, 6).map((row) => describeDeleteBlocker(row, bulkConfirm?.items || [])).join(" · ");
  const deletionBody = deletionBlocked
    ? `Chưa xóa mục nào. Bỏ chọn hoặc xử lý các mục bị chặn rồi xem trước lại: ${deletionBlockerText}${deletionBlockerRows.length > 6 ? ` · và ${deletionBlockerRows.length - 6} mục khác` : ""}.`
    : `Bạn sắp xóa vĩnh viễn ${bulkConfirm?.items?.length || 0} nhân vật. Thao tác không thể hoàn tác; máy chủ sẽ kiểm tra lại revision và tham chiếu trước khi xóa.`;

  return (
    <section className={`cc-character-manager${selectionMode ? " is-selection-mode" : ""}`}>
      <div className="cc-character-toolbar">
        <div className="cc-character-toolbar__row">
          <div className="cc-character-toolbar__pool cc-segmented" role="group" aria-label="Nhóm nhân vật">
            {POOL_TYPES.map((type) => <button key={type} type="button" className={poolType === type ? "is-active" : ""} aria-pressed={poolType === type} onClick={() => updateParams({ pool: type })}>{type === "limited" ? "Limited" : "Standard"}</button>)}
          </div>
          <select className="cc-select cc-character-toolbar__select" aria-label="Lọc trạng thái nhân vật" value={status} onChange={(event) => updateParams({ status: event.target.value })}>
            {STATUS_FILTERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select className="cc-select cc-character-toolbar__select" aria-label="Lọc theo trạng thái ảnh" value={imageFilter} onChange={(event) => updateParams({ image: event.target.value === "all" ? null : event.target.value })}>
            <option value="all">Tất cả ảnh</option>
            <option value="broken">Ảnh lỗi ({imageIssueCount})</option>
          </select>
          <label className="cc-character-toolbar__search"><span className="sr-only">Tìm nhân vật hoặc trang bị</span><input className="cc-input" value={searchInput} onChange={handleSearchChange} placeholder="Tìm nhân vật hoặc trang bị…" /></label>
          <div className="cc-character-toolbar__actions">
            <button type="button" className="cc-setting-action" onClick={load} disabled={loading || saving}>Tải lại</button>
            <button type="button" className="cc-setting-action" onClick={() => setImportOpen(true)} disabled={saving}>Import</button>
            <button type="button" className="cc-setting-action cc-setting-action--primary" onClick={() => navigate(`/admin/${gameId}/characters/new`)}>+ Thêm</button>
            <button type="button" className={`cc-setting-action${selectionMode ? " is-selection-active" : ""}`} aria-pressed={selectionMode} onClick={toggleSelectionMode}>{selectionMode ? `Chọn nhiều · ${selectedIds.size}` : "Chọn nhiều"}</button>
          </div>
        </div>
        <div className="cc-character-toolbar__meta">
          <span><strong>{visibleItems.length}</strong> thẻ · {total} kết quả · {filterDescription}</span>
          <span>{canReorder ? "Kéo thả hoặc dùng phím mũi tên để sắp xếp" : "Chọn Đang hoạt động và tắt tìm kiếm/lọc ảnh để sắp xếp"}</span>
          {saveMessage ? <span className="cc-character-toolbar__message" role="status">{saveMessage}</span> : null}
        </div>
      </div>

      <BulkCharacterToolbar
        count={selectedIds.size}
        saving={saving}
        selectionMode={selectionMode}
        allVisibleSelected={allVisibleSelected}
        visibleCount={visibleItems.length}
        onAction={requestBulkAction}
        onClear={() => setSelectedIds(new Set())}
        onSelectAll={toggleVisibleSelection}
        onExit={toggleSelectionMode}
      />

      <CharacterCatalogDrawer
        open={drawerOpen}
        initialItem={drawerItem}
        gameId={gameId}
        poolType={poolType}
        saving={saving}
        onSubmit={saveCharacter}
        onClose={() => { setDrawerOpen(false); setDrawerItem(undefined); }}
      />

      <CharacterImportDialog
        gameId={gameId}
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onApplied={async () => {
          setImportOpen(false);
          notifyCharacterCatalogChanged(gameId);
          await load();
        }}
      />

      {loading ? <CatalogSkeleton /> : null}
      {error ? <StateMessage type="error" title="Không tải được danh mục nhân vật" description={error.message} action={<button type="button" className="cc-setting-action" onClick={load}>Thử lại</button>} /> : null}
      {!loading && !error && visibleItems.length === 0 ? <StateMessage type="empty" title={imageFilter === "broken" ? "Không có ảnh lỗi đã phát hiện" : urlQuery || status !== "all" ? "Không có nhân vật phù hợp" : `Chưa có nhân vật ${poolType === "limited" ? "giới hạn" : "thường"}.`} description={imageFilter === "broken" ? "Ảnh lỗi được phát hiện khi ảnh thiếu URL hoặc trình duyệt không tải được ảnh." : urlQuery || status !== "all" ? "Thử đổi từ khóa hoặc bộ lọc để xem thêm kết quả." : "Bạn có thể thêm nhân vật mới để bắt đầu catalog."} compact /> : null}

      {!loading && !error && visibleItems.length ? (
        <CompactCharacterCardGrid
          items={visibleItems}
          saving={saving}
          savingIds={savingIds}
          selectionMode={selectionMode}
          brokenImageIds={brokenImageIds}
          onImageError={reportImageError}
          onImageLoad={reportImageLoad}
          canReorder={canReorder && !selectionMode}
          canMoveBefore={false}
          canMoveAfter={false}
          selectedIds={selectedIds}
          onToggleSelected={toggleSelected}
          onEdit={(item) => { setDrawerItem(item); setDrawerOpen(true); }}
          onProfile={(item) => navigate(`/admin/${gameId}/characters/${encodeURIComponent(item.slug)}`)}
          onMove={move}
          onDropReorder={dropReorder}
          onStatus={statusAction}
          onSwitchPool={switchPool}
          onDelete={(item) => setConfirm({ item })}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={`Xóa vĩnh viễn nhân vật “${confirm?.item?.name ?? ""}”?`}
        body="Nếu nhân vật đang được tham chiếu trong selected, scores, OBS preset hoặc equipment mapping, server sẽ chặn hard delete và đề xuất lưu trữ/ẩn."
        confirmLabel="Xóa vĩnh viễn"
        cancelLabel="Giữ lại"
        onCancel={() => setConfirm(null)}
        onConfirm={hardDelete}
      />

      <ConfirmDialog
        open={Boolean(bulkConfirm)}
        title={bulkConfirm?.type === "delete" ? (deletionBlocked ? "Không thể xóa an toàn" : `Xóa vĩnh viễn ${bulkConfirm.items.length} nhân vật?`) : `Xác nhận ${bulkConfirm?.type === "show" ? "hiện" : "ẩn"} ${bulkConfirm?.items?.length || 0} nhân vật?`}
        body={bulkConfirm?.type === "delete" ? deletionBody : bulkConfirm ? `Thao tác sẽ chuyển trạng thái sang “${bulkConfirm.type === "show" ? "Đang hoạt động" : "Đang ẩn"}” cho: ${bulkConfirm.items.slice(0, 8).map((item) => item.name).join(", ")}${bulkConfirm.items.length > 8 ? ` và ${bulkConfirm.items.length - 8} nhân vật khác` : ""}.` : ""}
        confirmLabel={bulkConfirm?.type === "delete" ? deletionBlocked ? "Đóng" : `Xóa ${bulkConfirm.items.length} mục` : bulkConfirm?.type === "show" ? "Hiện nhân vật" : "Ẩn nhân vật"}
        cancelLabel="Hủy"
        onCancel={() => setBulkConfirm(null)}
        onConfirm={() => {
          const pending = bulkConfirm;
          setBulkConfirm(null);
          if (pending?.type === "delete" && deletionBlocked) return;
          runBulkAction(pending.type, pending.items, pending.type === "delete" ? pending.preview : null);
        }}
      />
    </section>
  );
}
