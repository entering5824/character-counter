import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSelectedCharacters } from "@/features/dashboard/useDashboardState.js";
import { useCharacterCatalog } from "@/features/catalog/useCharacterCatalog.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { useEquipmentMappingEditor } from "@/features/catalog/useEquipmentMappingEditor.js";
import { useUnsavedChangesGuard } from "./useUnsavedChangesGuard.js";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import AdminShell from "@/features/shell/AdminShell.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { CharacterImage } from "@/shared/components/AssetImage.jsx";
import ConfirmDialog from "@/shared/components/ConfirmDialog.jsx";
import CharacterDisplayDropdown from "./CharacterDisplayDropdown.jsx";
import EquipmentImagePicker from "./EquipmentImagePicker.jsx";
import "./SettingsScreen.css";
import AppearanceSettingsScreen from "./AppearanceSettingsScreen.jsx";

function characterKey(character) {
  return character?.slug || character?.name || "";
}

function VisibilityIcon({ visible }) {
  return visible ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.75" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 3 18 18" />
      <path d="M10.6 6.2A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.3 3.1M6.4 6.5C3.9 8.2 2.5 12 2.5 12s3.5 6 9.5 6c1.3 0 2.5-.3 3.5-.7" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

function MappingStatusIcon({ valid }) {
  return valid ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </svg>
  );
}

function MappingStatus({ valid }) {
  return <span className={["cc-mapping-status", valid ? "is-valid" : "is-missing"].join(" ")}><MappingStatusIcon valid={valid} />{valid ? "Đã liên kết" : "Thiếu liên kết"}</span>;
}

function SettingWorkspace({ gameId, section }) {
  const navigate = useNavigate();
  const { hasPrivateCapability } = useAuth();
  const hasPrivateControlAccess = hasPrivateCapability(PRIVATE_CAPABILITIES.SETTINGS);
  const canEditEquipment = hasPrivateCapability(PRIVATE_CAPABILITIES.CATALOG);
  const canManageRows = hasPrivateControlAccess;
  const { gameId: contextGameId, setGameId } = useGame();
  const { catalog, loading: catalogLoading, error: catalogError, refetch: refetchCatalog } = useCharacterCatalog(gameId);
  const availableCharacters = catalog.availableCharacters;
  const equipmentOptions = useMemo(() => catalog.equipment.filter((item) => item.id), [catalog.equipment]);
  const equipmentById = useMemo(() => new Map(equipmentOptions.map((item) => [item.id, item])), [equipmentOptions]);
  const [tracked, setTracked] = useSelectedCharacters(gameId);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [displayFilter, setDisplayFilter] = useState("all");
  const [sortMode, setSortMode] = useState("name");
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkEquipmentId, setBulkEquipmentId] = useState("");
  const [confirmResetMapping, setConfirmResetMapping] = useState(false);
  const toast = useToast();

  const characterNames = useMemo(() => availableCharacters.map((character) => character.name), [availableCharacters]);
  const characterKeyByName = useMemo(
    () => new Map(availableCharacters.map((character) => [character.name, characterKey(character)])),
    [availableCharacters],
  );
  const defaultEquipmentMapping = useMemo(() => {
    const next = {};
    for (const character of availableCharacters) next[character.name] = character.equipmentId || "";
    return next;
  }, [availableCharacters]);
  const {
    mappingDraft,
    pendingCount: pendingMappingCount,
    dirty: mappingDirty,
    loading: mappingLoading,
    saving: savingMapping,
    error: mappingError,
    updateCharacter: updateCharacterMapping,
    updateMany: updateManyMappings,
    replaceDraft: replaceMappingDraft,
    saveNow: saveMappingNow,
    retry: retryMappingSave,
    discard: discardMappingChanges,
  } = useEquipmentMappingEditor({
    gameId,
    characterNames,
    defaultMapping: defaultEquipmentMapping,
    enabled: canEditEquipment,
  });
  const navigationGuard = useUnsavedChangesGuard(mappingDirty, { onDiscard: discardMappingChanges });

  useEffect(() => {
    if (section !== "display") navigate(`/admin/${gameId}/settings?section=display`, { replace: true });
  }, [gameId, navigate, section]);

  useEffect(() => {
    if (contextGameId !== gameId) setGameId(gameId);
  }, [contextGameId, gameId, setGameId]);

  useEffect(() => {
    if (!mappingError) return;
    const conflict = mappingError.status === 409;
    toast({
      body: conflict
        ? "Phát hiện thay đổi từ tab hoặc thiết bị khác. Bản nháp đã được hợp nhất và sẽ thử lưu lại."
        : "Không thể lưu liên kết trang bị. Bản nháp vẫn được giữ trên thiết bị.",
      type: conflict ? "warning" : "error",
      uniqueID: "mapping-autosave",
    });
  }, [mappingError, toast]);

  const trackedSet = useMemo(() => new Set(tracked), [tracked]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const filteredCharacters = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLocaleLowerCase("vi");
    const result = availableCharacters.filter((character) => {
      const visible = trackedSet.has(characterKey(character));
      const equipmentId = mappingDraft[character.name] || character.equipmentId || "";
      if (displayFilter === "visible" && !visible) return false;
      if (displayFilter === "hidden" && visible) return false;
      if (displayFilter === "missing" && equipmentId) return false;
      if (!normalizedQuery) return true;
      const equipment = equipmentById.get(equipmentId);
      return character.name.toLocaleLowerCase("vi").includes(normalizedQuery)
        || character.slug?.toLocaleLowerCase("vi").includes(normalizedQuery)
        || equipment?.label?.toLocaleLowerCase("vi").includes(normalizedQuery);
    });

    return [...result].sort((left, right) => {
      if (sortMode === "group") {
        const groupDelta = Number(left.poolType === "standard") - Number(right.poolType === "standard");
        if (groupDelta !== 0) return groupDelta;
      }
      if (sortMode === "equipment") {
        const leftLabel = equipmentById.get(mappingDraft[left.name])?.label || "";
        const rightLabel = equipmentById.get(mappingDraft[right.name])?.label || "";
        const equipmentDelta = leftLabel.localeCompare(rightLabel, "vi");
        if (equipmentDelta !== 0) return equipmentDelta;
      }
      return left.name.localeCompare(right.name, "vi");
    });
  }, [availableCharacters, deferredQuery, displayFilter, equipmentById, mappingDraft, sortMode, trackedSet]);

  const filteredNames = useMemo(() => filteredCharacters.map((character) => character.name), [filteredCharacters]);
  const filteredSelectedCount = useMemo(
    () => filteredNames.reduce((count, name) => count + Number(selectedSet.has(name)), 0),
    [filteredNames, selectedSet],
  );
  const allFilteredSelected = filteredNames.length > 0 && filteredSelectedCount === filteredNames.length;
  const missingMappingCount = useMemo(
    () => characterNames.reduce((count, name) => count + Number(!mappingDraft[name]), 0),
    [characterNames, mappingDraft],
  );
  const visibleCharacterCount = availableCharacters.reduce((count, character) => count + Number(trackedSet.has(characterKey(character))), 0);
  const hasActiveFilters = Boolean(query.trim() || displayFilter !== "all");

  const toggleTracked = useCallback((character) => {
    if (!hasPrivateControlAccess) return;
    const key = characterKey(character);
    const willShow = !trackedSet.has(key);
    setTracked((current) => {
      const next = new Set(current);
      if (willShow) next.add(key);
      else next.delete(key);
      return [...next];
    });
    toast({ body: `${willShow ? "Đã hiển thị" : "Đã ẩn"} ${character.name} trên Home và OBS.`, uniqueID: "tracked-character" });
  }, [hasPrivateControlAccess, setTracked, toast, trackedSet]);

  const toggleSelected = useCallback((name) => {
    setSelectedIds((current) => current.includes(name)
      ? current.filter((item) => item !== name)
      : [...current, name]);
  }, []);

  const toggleFilteredSelection = useCallback(() => {
    const filtered = new Set(filteredNames);
    setSelectedIds((current) => allFilteredSelected
      ? current.filter((name) => !filtered.has(name))
      : [...new Set([...current, ...filteredNames])]);
  }, [allFilteredSelected, filteredNames]);

  const updateSelectedVisibility = useCallback((visible) => {
    if (!hasPrivateControlAccess || !selectedIds.length) return;
    const keys = new Set(selectedIds.map((name) => characterKeyByName.get(name)).filter(Boolean));
    setTracked((current) => visible
      ? [...new Set([...current, ...keys])]
      : current.filter((key) => !keys.has(key)));
    toast({ body: `${visible ? "Đã hiển thị" : "Đã ẩn"} ${keys.size} nhân vật trên Home và OBS.`, uniqueID: "tracked-bulk" });
  }, [characterKeyByName, hasPrivateControlAccess, selectedIds, setTracked, toast]);

  const selectAllCharacters = useCallback(() => {
    if (!hasPrivateControlAccess) return;
    const allKeys = availableCharacters.map(characterKey).filter(Boolean);
    setTracked(allKeys);
    toast({ body: `Đã hiển thị tất cả ${allKeys.length} nhân vật trên Home và OBS.`, uniqueID: "tracked-all" });
  }, [availableCharacters, hasPrivateControlAccess, setTracked, toast]);

  const deselectAllCharacters = useCallback(() => {
    if (!hasPrivateControlAccess) return;
    setTracked([]);
    toast({ body: "Đã ẩn tất cả nhân vật trên Home và OBS.", uniqueID: "tracked-none" });
  }, [hasPrivateControlAccess, setTracked, toast]);

  const removeTrackedByKey = useCallback((key, name) => {
    if (!hasPrivateControlAccess) return;
    setTracked((current) => current.filter((k) => k !== key));
    toast({ body: `Đã ẩn ${name || "nhân vật"} trên Home và OBS.`, uniqueID: "tracked-remove" });
  }, [hasPrivateControlAccess, setTracked, toast]);

  const applyBulkEquipment = useCallback((mode) => {
    if (!canEditEquipment || !selectedIds.length) return;
    const updates = {};
    for (const name of selectedIds) {
      if (mode === "clear") updates[name] = "";
      else if (mode === "default") updates[name] = defaultEquipmentMapping[name] || "";
      else updates[name] = bulkEquipmentId;
    }
    updateManyMappings(updates);
    toast({ body: `Đã cập nhật ${selectedIds.length} liên kết trong bản nháp.`, uniqueID: "equipment-bulk" });
  }, [bulkEquipmentId, canEditEquipment, defaultEquipmentMapping, selectedIds, toast, updateManyMappings]);

  const clearFilters = useCallback(() => {
    setQuery("");
    setDisplayFilter("all");
  }, []);

  const resetMappingDefaults = useCallback(() => {
    replaceMappingDraft(defaultEquipmentMapping);
    setConfirmResetMapping(false);
    toast({ body: "Đã khôi phục mapping mặc định trong bản nháp.", uniqueID: "mapping-reset" });
  }, [defaultEquipmentMapping, replaceMappingDraft, toast]);

  const mappingSaveControls = canEditEquipment ? (
    <div className="cc-mapping-save-controls">
      <span role="status" aria-live="polite" className={["cc-save-indicator", mappingError ? "is-error" : savingMapping || mappingLoading ? "is-saving" : mappingDirty ? "is-dirty" : "is-saved"].join(" ")}>
        {mappingLoading
          ? "Đang tải liên kết…"
          : savingMapping
            ? `Đang lưu ${pendingMappingCount} thay đổi…`
            : mappingError
              ? `${pendingMappingCount} thay đổi đang chờ`
              : mappingDirty
                ? `${pendingMappingCount} thay đổi chưa lưu`
                : "Đã lưu"}
      </span>
      {mappingDirty ? <button type="button" className="cc-setting-action cc-setting-action--primary" disabled={savingMapping} onClick={() => saveMappingNow().catch(() => {})}>Lưu ngay</button> : null}
      {mappingError ? <button type="button" className="cc-setting-action" disabled={savingMapping} onClick={() => retryMappingSave().catch(() => {})}>Thử lại</button> : null}
      <button type="button" className="cc-setting-action" disabled={mappingLoading || savingMapping} onClick={() => setConfirmResetMapping(true)}>Khôi phục liên kết</button>
    </div>
  ) : <span className="cc-display-readonly-note">Liên kết trang bị chỉ đọc</span>;

  return (
    <>
      <AdminShell
        title="Thiết lập hiển thị"
        subtitle={`${catalog.config.label} · Home và OBS`}
        gameId={gameId}
        routeBase="/admin"
        routeSuffix="settings"
        routeQuery="section=display"
        requestNavigation={navigationGuard.requestNavigation}
      >
        <nav className="cc-appearance-tabs" aria-label="Thiết lập">
          <Link to={`/admin/${gameId}/settings?section=display`} aria-current="page">Đội hình Home &amp; OBS</Link>
          <Link to={`/admin/${gameId}/settings?section=appearance`}>Giao diện</Link>
        </nav>
        {catalogLoading ? (
          <div className="cc-display-loading" role="status" aria-live="polite" aria-label="Đang tải danh mục nhân vật">{Array.from({ length: 7 }, (_, index) => <span key={index} />)}</div>
        ) : catalogError ? (
          <StateMessage type="error" title="Không tải được danh mục nhân vật" description="Dữ liệu danh mục đang tạm thời không sẵn sàng." action={<button type="button" className="cc-button-accent rounded-xl px-5 py-2 text-sm font-bold" onClick={() => refetchCatalog().catch(() => {})}>Thử lại</button>} />
        ) : availableCharacters.length === 0 ? (
          <StateMessage type="empty" title={`Chưa có dữ liệu cho ${catalog.config.label}`} description="Chưa có nhân vật phù hợp trong danh mục của game này." />
        ) : (
          <section className="cc-display-settings" aria-labelledby="display-settings-title">
            <header className="cc-display-settings__heading">
              <div className="cc-display-settings__intro">
                <h1 id="display-settings-title">Đội hình Home & OBS</h1>
                <p>Chọn nhân vật hiển thị và ghép trang bị cho từng người.</p>
                <div className="cc-display-overview" aria-label="Tổng quan thiết lập">
                  <span><strong>{visibleCharacterCount}/{availableCharacters.length}</strong> đang hiển thị</span>
                  <span><strong>{availableCharacters.length - missingMappingCount}/{availableCharacters.length}</strong> đã liên kết trang bị</span>
                </div>
              </div>
              {mappingSaveControls}
            </header>

            <CharacterDisplayDropdown
              characters={availableCharacters}
              tracked={tracked}
              onToggle={toggleTracked}
              onSelectAll={selectAllCharacters}
              onDeselectAll={deselectAllCharacters}
              onRemoveKey={removeTrackedByKey}
              disabled={!hasPrivateControlAccess}
              gameId={gameId}
              characterKey={characterKey}
            />

            <section className="cc-display-filter-layer" aria-labelledby="display-filter-title">
              <h2 id="display-filter-title" className="cc-layer-label">Bộ lọc</h2>
            <div className="cc-display-toolbar">
              <div className="cc-display-toolbar__search"><TextInput label="Tìm nhân vật" value={query} onChange={setQuery} placeholder="Tìm nhân vật, mã hoặc trang bị…" hasClear width="100%" /></div>
              <div className="cc-display-filters" aria-label="Lọc nhân vật">
                {[["all", "Tất cả"], ["visible", "Đang hiển thị"], ["hidden", "Đã ẩn"], ["missing", "Chưa liên kết"]].map(([id, label]) => (
                  <button key={id} type="button" className={displayFilter === id ? "is-active" : ""} aria-pressed={displayFilter === id} onClick={() => setDisplayFilter(id)}>{label}</button>
                ))}
              </div>
              <label className="cc-display-sort"><span>Sắp xếp</span><select className="cc-select" value={sortMode} onChange={(event) => setSortMode(event.target.value)}><option value="name">Tên A → Z</option><option value="group">Nhóm nhân vật</option><option value="equipment">Trang bị</option></select></label>
              <div className="cc-display-toolbar__summary"><span>{filteredCharacters.length} kết quả</span>{canManageRows ? <button type="button" className="cc-display-mobile-select" onClick={toggleFilteredSelection} disabled={!filteredCharacters.length} aria-pressed={allFilteredSelected}>{allFilteredSelected ? `Bỏ chọn ${filteredCharacters.length}` : `Chọn cả ${filteredCharacters.length}`}</button> : null}{hasActiveFilters ? <button type="button" className="cc-setting-action" onClick={clearFilters}>Xóa bộ lọc</button> : null}</div>
            </div>
            </section>

            {canManageRows && selectedIds.length ? (
              <section className="cc-display-selection-layer" aria-labelledby="display-selection-title">
              <h2 id="display-selection-title" className="cc-layer-label">Đã chọn {selectedIds.length}</h2>
              <div className="cc-display-bulk" role="toolbar" aria-label="Thao tác hàng loạt">
                {hasPrivateControlAccess ? <><button type="button" className="cc-setting-action" disabled={!selectedIds.length} onClick={() => updateSelectedVisibility(true)}><VisibilityIcon visible />Hiển thị</button><button type="button" className="cc-setting-action" disabled={!selectedIds.length} onClick={() => updateSelectedVisibility(false)}><VisibilityIcon visible={false} />Ẩn</button></> : null}
                {canEditEquipment ? <><div className="cc-display-bulk__equipment"><span>Trang bị</span><EquipmentImagePicker options={equipmentOptions} value={bulkEquipmentId} onChange={setBulkEquipmentId} gameId={gameId} label="Trang bị gán hàng loạt" placeholder="Chọn trang bị…" allowClear={false} disabled={!selectedIds.length} /></div><button type="button" className="cc-setting-action cc-setting-action--primary" disabled={!selectedIds.length || !bulkEquipmentId} onClick={() => applyBulkEquipment("assign")}>Áp dụng</button><button type="button" className="cc-setting-action" disabled={!selectedIds.length} onClick={() => applyBulkEquipment("default")}>Mặc định</button><button type="button" className="cc-setting-action cc-setting-action--destructive" disabled={!selectedIds.length} onClick={() => applyBulkEquipment("clear")}>Xóa liên kết</button></> : null}
                {selectedIds.length ? <button type="button" className="cc-setting-action cc-display-bulk__clear" onClick={() => setSelectedIds([])}>Bỏ chọn tất cả</button> : null}
              </div>
              </section>
            ) : null}

            <div className="cc-display-table-wrap">
              <table className="cc-display-table">
                <thead><tr>{canManageRows ? <th><input type="checkbox" checked={allFilteredSelected} onChange={toggleFilteredSelection} disabled={!filteredCharacters.length} aria-label="Chọn tất cả kết quả" /></th> : null}<th>Nhân vật</th><th>Hiển thị (Home + OBS)</th><th>Trang bị</th><th>Liên kết</th></tr></thead>
                <tbody>
                  {filteredCharacters.map((character) => {
                    const equipmentId = mappingDraft[character.name] || "";
                    const selected = selectedSet.has(character.name);
                    const visible = trackedSet.has(characterKey(character));
                    return (
                      <tr key={character.name} className={[!equipmentId ? "is-missing" : "", selected ? "is-selected" : ""].filter(Boolean).join(" ")}>
                        {canManageRows ? <td className="cc-display-cell--select"><input type="checkbox" checked={selected} onChange={() => toggleSelected(character.name)} aria-label={`Chọn ${character.name}`} /></td> : null}
                        <td className="cc-display-cell--character"><div className="cc-display-character"><CharacterImage src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="lazy" /><span><strong>{character.name}</strong><small>{character.slug || character.name} · {character.poolType === "standard" ? "Standard" : "Limited"}</small></span></div></td>
                        <td className="cc-display-cell--visibility">{hasPrivateControlAccess ? <button type="button" className={["cc-visibility-toggle", visible ? "is-visible" : ""].filter(Boolean).join(" ")} aria-pressed={visible} aria-label={`${visible ? "Ẩn" : "Hiển thị"} ${character.name} trên Home và OBS`} onClick={() => toggleTracked(character)}><VisibilityIcon visible={visible} /><span>{visible ? "Hiển thị" : "Đã ẩn"}</span></button> : <span className={["cc-visibility-readonly", visible ? "is-visible" : ""].filter(Boolean).join(" ")}><VisibilityIcon visible={visible} />{visible ? "Hiển thị" : "Đã ẩn"}</span>}</td>
                        <td className="cc-display-cell--equipment"><span className="cc-display-cell-label">Trang bị <MappingStatus valid={Boolean(equipmentId)} /></span><div className="cc-display-equipment"><EquipmentImagePicker options={equipmentOptions} value={equipmentId} onChange={(id) => updateCharacterMapping(character.name, id)} gameId={gameId} label={`Trang bị cho ${character.name}`} disabled={!canEditEquipment || mappingLoading} /></div></td>
                        <td className="cc-display-cell--status"><MappingStatus valid={Boolean(equipmentId)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!filteredCharacters.length ? <StateMessage type="empty" title="Không tìm thấy nhân vật nào" description="Thử điều chỉnh bộ lọc hoặc từ khóa tìm kiếm." compact /> : null}
            </div>
          </section>
        )}
      </AdminShell>

      <ConfirmDialog open={confirmResetMapping} title="Khôi phục toàn bộ mapping mặc định?" body={`Thao tác sẽ thay thế mapping hiện tại trong bản nháp. Hiện có ${missingMappingCount} nhân vật thiếu liên kết.`} confirmLabel="Khôi phục mapping" cancelLabel="Giữ nguyên" onCancel={() => setConfirmResetMapping(false)} onConfirm={resetMappingDefaults} />
      <ConfirmDialog open={navigationGuard.blocked} title="Rời trang khi còn thay đổi chưa lưu?" body={`Có ${pendingMappingCount} thay đổi mapping chưa được server xác nhận.`} confirmLabel="Bỏ thay đổi và rời trang" cancelLabel="Ở lại" onCancel={navigationGuard.cancelNavigation} onConfirm={navigationGuard.confirmNavigation} />
    </>
  );
}

export default function SettingsScreen() {
  const { game } = useParams();
  const [searchParams] = useSearchParams();
  const section = searchParams.get("section") || "display";
  if (section === "appearance") return <AppearanceSettingsScreen key={game} gameId={game} />;
  return <SettingWorkspace key={game} gameId={game} section={section} />;
}
