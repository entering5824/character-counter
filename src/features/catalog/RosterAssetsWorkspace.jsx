import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import Dialog from "@/shared/components/Dialog.jsx";
import CachedImage from "@/shared/components/CachedImage.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { notifyCharacterCatalogChanged } from "./useCharacterCatalog.js";
import { useSessionState } from "@/shared/lib/sessionState.js";
import "./RosterAssetsWorkspace.css";
import {
  assignRosterAssets, fetchRosterAssets, triggerRosterAssetSync, updateRosterSelection, uploadRosterAsset, deleteRosterAsset, replaceRosterAsset,
} from "@/shared/api/rosterAssetsApi.js";

const FILTERS = [
  ["all", "Tất cả"], ["visible", "Đang hiển thị"], ["missing-weapon", "Thiếu weapon"],
  ["character-image", "Ảnh nhân vật lỗi / thiếu"], ["weapon-image", "Ảnh weapon lỗi / thiếu"],
  ["pending", "Chờ gán"], ["error", "Asset lỗi"],
];

function matchesFilter(character, filter) {
  if (filter === "all") return true;
  if (filter === "visible") return character.rosterVisible;
  if (filter === "missing-weapon") return !character.equipment?.slug;
  if (filter === "character-image") return (!character.characterAsset && !character.characterImageUrl && !character.image) || character.characterAsset?.syncState === "missing" || character.issues?.character === true;
  if (filter === "weapon-image") return Boolean(character.equipment?.slug) && (!character.equipment?.asset && !character.equipment?.image || character.equipment?.asset?.syncState === "missing" || character.issues?.weapon === true);
  if (filter === "pending") return character.issues?.pending || !character.equipment?.slug;
  return assetHealth(character)[0] === filter;
}

function assetHealth(character) {
  if (character.characterAsset?.syncState === "missing" || character.equipment?.asset?.syncState === "missing") return ["error", "Asset lỗi"];
  if (character.issues?.pending) return ["pending", "Cần gán ảnh"];
  if (!character.equipment?.slug) return ["missing-weapon", "Thiếu weapon"];
  return ["ready", "Đầy đủ"];
}

const AssetThumb = memo(function AssetThumb({ asset, alt, className = "" }) {
  return <CachedImage src={asset?.url} alt={alt} fallbackLabel={alt} className={className} loading="lazy" />;
});

function AssetPicker({ open, target, assets, onClose, onChoose, onClear, onUpload, onReplace, onDelete, saving, error, message }) {
  const [query, setQuery] = useState("");
  const [preserveWeapon, setPreserveWeapon] = useState(Boolean(target?.character?.equipment?.slug));
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const candidates = useMemo(() => assets.filter((asset) => (
    asset.kind === target?.kind && (!deferredQuery || [asset.displayName, asset.storagePath].some((value) => value.toLowerCase().includes(deferredQuery)))
  )), [assets, deferredQuery, target?.kind]);
  return (
    <Dialog open={open} onClose={onClose} title={target?.kind === "weapon" ? "Thư viện ảnh weapon" : "Thư viện ảnh nhân vật"} description={target?.character ? `Chọn ảnh để gán cho ${target.character.name}.` : "Tải lên hoặc xóa ảnh trong thư viện."} panelClassName="cc-dialog cc-asset-picker-dialog">
      {error ? <p role="alert" className="cc-roster-error">{error.message}</p> : null}
      {message ? <p role="status" className="text-sm text-emerald-300">{message}</p> : null}
      <button type="button" className="cc-setting-action mt-3" onClick={onClose} disabled={saving}>Đóng</button>
      {target?.character && (target.kind === "character" ? target.character.imagePath : target.character.equipment?.imagePath) ? <button type="button" className="cc-setting-action mt-3" onClick={onClear} disabled={saving}>Bỏ ảnh đang gán</button> : null}
      <label className="cc-setting-action mt-3 cc-asset-upload">Tải ảnh lên <input className="cc-asset-upload__input" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={saving} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onUpload(file); }} /></label>
      <p className="text-sm text-zinc-400">Ảnh tối đa 1 MB. Ảnh đang được gán không thể xóa.</p>
      <p className="mt-3 text-sm text-zinc-400">{candidates.length} ảnh{target?.character ? " · Chọn thumbnail để lưu ngay." : "."}</p>
      {target?.kind === "weapon" && target?.character?.equipment?.slug ? <label className="mt-3 block text-sm"><input type="checkbox" checked={preserveWeapon} onChange={(event) => setPreserveWeapon(event.target.checked)} /> Giữ weapon hiện tại, chỉ thay ảnh</label> : null}
      <input className="cc-input mt-5 w-full" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên file asset…" autoFocus />
      <div className="cc-asset-picker-grid mt-4" aria-busy={saving}>
        {candidates.map((asset) => <div key={asset.id}>{target?.character ? <button type="button" className="cc-asset-choice" onClick={() => onChoose(asset, preserveWeapon)} disabled={saving || asset.syncState !== "ready"}>
          <AssetThumb asset={asset} alt={asset.displayName} className="cc-asset-choice__image" />
          <span title={asset.storagePath}>{asset.displayName}</span>
        </button> : <div className="cc-asset-choice"><AssetThumb asset={asset} alt={asset.displayName} className="cc-asset-choice__image" /><span title={asset.storagePath}>{asset.displayName}</span></div>}<label className="cc-setting-action cc-asset-upload">Thay tệp<input className="cc-asset-upload__input" aria-label={`Thay tệp ${asset.displayName}`} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" disabled={saving} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onReplace(asset, file); }} /></label><button type="button" className="cc-setting-action" disabled={saving} onClick={() => onDelete(asset)}>Xóa ảnh</button></div>)}
      </div>
      {!candidates.length ? <p className="mt-5 text-sm text-zinc-400">Không có asset phù hợp.</p> : null}
    </Dialog>
  );
}

const RosterCharacterCard = memo(function RosterCharacterCard({ character, checked, onCheck, saving, onVisible, onPick, sortMode = false, position = 0, total = 0, onMove }) {
  const [healthClass, healthLabel] = assetHealth(character);
  const [dragging, setDragging] = useState(false);
  const [dropTarget, setDropTarget] = useState(false);
  return (
    <article className={`cc-admin-character-card cc-roster-card${healthClass === "error" ? " is-asset-error" : healthClass === "pending" ? " is-pending" : ""}${dragging ? " is-dragging" : ""}${dropTarget ? " is-drop-target" : ""}`} role="listitem" onDragOver={(event) => { if (sortMode) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }} onDragEnter={() => { if (sortMode) setDropTarget(true); }} onDragLeave={(event) => { if (sortMode && !event.currentTarget.contains(event.relatedTarget)) setDropTarget(false); }} onDrop={(event) => { if (!sortMode) return; event.preventDefault(); const source = event.dataTransfer.getData("text/roster-slug"); setDropTarget(false); if (source && source !== character.slug) onMove(source, character.slug); }}>
      <div className="cc-admin-character-card__topline cc-roster-card__topline">
        {sortMode ? <button type="button" className="cc-roster-drag-handle" draggable={!saving} aria-label={`Kéo để sắp xếp ${character.name}`} title="Kéo thẻ để sắp xếp" onDragStart={(event) => { setDragging(true); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/roster-slug", character.slug); }} onDragEnd={() => setDragging(false)} onKeyDown={(event) => { if (event.key === "ArrowUp") { event.preventDefault(); onMove(character.slug, -1); } if (event.key === "ArrowDown") { event.preventDefault(); onMove(character.slug, 1); } }} disabled={saving}>⠿ <span>Đang sắp xếp</span></button> : <label className="cc-roster-card__select"><input type="checkbox" aria-label={`Chọn ${character.name}`} checked={checked} onChange={() => onCheck(character.id)} disabled={saving} /></label>}
        <span className={`cc-admin-character-card__status${character.active ? " is-active" : ""}`}>{character.active ? "Đang hoạt động" : "Đang ẩn"}</span>
        <span className={`cc-asset-health is-${healthClass}`}>{healthLabel}</span>
      </div>
      <div className="cc-admin-character-card__identity cc-roster-card__identity">
        <button type="button" className="cc-roster-card__character-image" aria-label={`Chọn ảnh nhân vật ${character.name}`} onClick={() => onPick(character, "character")} disabled={saving || sortMode}>
          <AssetThumb asset={character.characterAsset || { url: character.characterImageUrl || character.image }} alt={character.name} className="cc-roster-portrait" />
          <span>Đổi ảnh</span>
        </button>
        <div className="cc-admin-character-card__copy"><h3 title={character.name}>{character.name}</h3><p title={character.slug}>{character.slug}</p><span>{character.pool === "standard" ? "Standard" : "Limited"}{character.rarity ? ` · ${character.rarity}★` : ""}</span></div>
        {!sortMode ? <button type="button" className={`cc-roster-toggle${character.rosterVisible ? " is-on" : ""}`} aria-pressed={character.rosterVisible} onClick={() => onVisible(character)} disabled={saving}>{character.rosterVisible ? "Đang hiện" : "Đang ẩn"}</button> : null}
      </div>
      <div className="cc-roster-card__weapon">
        <span className="cc-roster-card__weapon-label">WEAPON SIGNATURE</span>
        <button type="button" className="cc-roster-weapon" disabled={saving || sortMode} aria-label={`Chọn weapon cho ${character.name}`} onClick={() => onPick(character, "weapon")}>
          <AssetThumb asset={character.equipment?.asset || { url: character.equipment?.image }} alt={character.equipment?.name || "Weapon"} className="cc-roster-weapon__image" />
          <span><strong>{character.equipment?.name || "Chưa gán weapon"}</strong><small>{character.equipment?.slug || "Chọn weapon / đổi ảnh"}</small></span>
          <span className="cc-roster-card__edit" aria-hidden="true">Sửa</span>
        </button>
      </div>
      <div className="cc-admin-character-card__actions cc-roster-card__actions">{sortMode ? <><button type="button" onClick={() => onMove(character.slug, -1)} disabled={saving || position === 0}>↑ Lên</button><span className="cc-roster-sort-position">{position + 1} / {total}</span><button type="button" onClick={() => onMove(character.slug, 1)} disabled={saving || position === total - 1}>↓ Xuống</button></> : <><button type="button" onClick={() => onPick(character, "character")} disabled={saving}>Chọn ảnh nhân vật</button><button type="button" onClick={() => onPick(character, "weapon")} disabled={saving}>Chọn ảnh weapon</button></>}</div>
    </article>
  );
});

export default function RosterAssetsWorkspace({ gameId }) {
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState(null);
  const [viewState, setViewState] = useSessionState(`cc-admin-roster-view:${gameId}`, { filter: "all", query: "" });
  const { filter, query } = viewState;
  const [picker, setPicker] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [checkedIds, setCheckedIds] = useState(() => new Set());
  const [bulkPreview, setBulkPreview] = useState(null);
  const [sortMode, setSortMode] = useState(false);
  const [rosterDraft, setRosterDraft] = useState([]);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const load = useCallback(async () => {
    try { setError(null); setWorkspace(await fetchRosterAssets(gameId)); } catch (nextError) { setError(nextError); }
  }, [gameId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!sortMode && workspace) setRosterDraft(workspace.rosterOrder || workspace.characters.filter((item) => item.rosterVisible).map((item) => item.slug));
  }, [sortMode, workspace]);
  const rows = useMemo(() => (workspace?.characters || []).filter((character) => {
    const values = [character.name, character.slug, character.equipment?.name, character.equipment?.asset?.displayName];
    return matchesFilter(character, filter) && (!deferredQuery || values.some((value) => String(value || "").toLowerCase().includes(deferredQuery)));
  }), [deferredQuery, filter, workspace?.characters]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([id]) => [id, (workspace?.characters || []).filter((character) => matchesFilter(character, id)).length])), [workspace?.characters]);
  const imageMetrics = useMemo(() => {
    const characters = workspace?.characters || [];
    const characterReady = characters.filter((item) => Boolean(item.characterAsset?.url || item.characterImageUrl || item.image) && item.characterAsset?.syncState !== "missing" && item.issues?.character !== true).length;
    const characterNeedsAttention = characters.filter((item) => matchesFilter(item, "character-image")).length;
    const weaponLinked = characters.filter((item) => Boolean(item.equipment?.slug)).length;
    const weaponReady = characters.filter((item) => Boolean(item.equipment?.slug && (item.equipment?.asset?.url || item.equipment?.image) && item.equipment?.asset?.syncState !== "missing" && item.issues?.weapon !== true)).length;
    const weaponNeedsAttention = characters.filter((item) => matchesFilter(item, "weapon-image")).length;
    return { characterReady, characterNeedsAttention, weaponLinked, weaponReady, weaponNeedsAttention };
  }, [workspace?.characters]);
  const visibleCount = counts.visible || 0;
  const allRowsSelected = rows.length > 0 && rows.every((item) => checkedIds.has(item.id));
  const savedRosterOrder = workspace?.rosterOrder?.length ? workspace.rosterOrder : workspace?.characters.filter((item) => item.rosterVisible).map((item) => item.slug) || [];
  const rosterOrderChanged = savedRosterOrder.length !== rosterDraft.length || savedRosterOrder.some((slug, index) => slug !== rosterDraft[index]);
  const saveSelection = useCallback(async (next) => {
    const previous = workspace;
    setSaving(true); setError(null); setMessage("");
    setWorkspace((current) => ({ ...current, characters: current.characters.map((item) => ({ ...item, rosterVisible: next.includes(item.slug) })) }));
    try {
      const pool = await updateRosterSelection(gameId, next);
      setWorkspace((current) => ({ ...current, rosterOrder: pool.selected, characters: current.characters.map((item) => ({ ...item, rosterVisible: pool.selected.includes(item.slug) })) }));
      setRosterDraft(pool.selected);
      setMessage("Đã lưu roster chung cho Home / OBS."); setBulkPreview(null); setCheckedIds(new Set());
    } catch (nextError) { setWorkspace(previous); setError(nextError); } finally { setSaving(false); }
  }, [gameId, workspace]);
  const toggleVisible = useCallback(async (character) => {
    if (!workspace) return;
    const selected = workspace.rosterOrder?.length ? workspace.rosterOrder : workspace.characters.filter((item) => item.rosterVisible).map((item) => item.slug);
    const next = character.rosterVisible ? selected.filter((slug) => slug !== character.slug) : [...selected, character.slug];
    await saveSelection(next);
  }, [saveSelection, workspace]);
  const orderedRosterRows = useMemo(() => {
    if (!sortMode) return rows;
    const bySlug = new Map((workspace?.characters || []).map((character) => [character.slug, character]));
    return rosterDraft.map((slug) => bySlug.get(slug)).filter(Boolean);
  }, [rosterDraft, rows, sortMode, workspace?.characters]);
  const moveRosterEntry = useCallback((slug, target) => {
    setRosterDraft((current) => {
      const from = current.indexOf(slug);
      if (from < 0) return current;
      const next = [...current];
      const [entry] = next.splice(from, 1);
      const to = typeof target === "number" ? from + target : next.indexOf(target);
      if (to < 0) return current;
      next.splice(Math.max(0, Math.min(to, next.length)), 0, entry);
      return next;
    });
  }, []);
  const cancelRosterSort = () => {
    setRosterDraft(savedRosterOrder);
    setSortMode(false);
    setMessage("");
  };
  const saveRosterSort = async () => {
    if (!sortMode || saving) return;
    setSaving(true); setError(null); setMessage("");
    try {
      const pool = await updateRosterSelection(gameId, rosterDraft);
      setWorkspace((current) => current ? { ...current, rosterOrder: pool.selected, characters: current.characters.map((item) => ({ ...item, rosterVisible: pool.selected.includes(item.slug) })) } : current);
      setRosterDraft(pool.selected);
      setSortMode(false);
      setMessage("Đã lưu thứ tự roster cho Home / OBS.");
      notifyCharacterCatalogChanged(gameId);
    } catch (nextError) {
      setError(nextError);
      setMessage("Chưa lưu được thứ tự. Bản nháp vẫn được giữ để thử lại.");
    } finally { setSaving(false); }
  };
  const selectionInCurrentOrder = (visibleForIds = null, visible = null) => {
    const selected = new Set(workspace.characters.filter((item) => {
      const nextVisible = visibleForIds?.has(item.id) ? visible : item.rosterVisible;
      return nextVisible;
    }).map((item) => item.slug));
    const ordered = (workspace.rosterOrder || []).filter((slug) => selected.has(slug));
    const included = new Set(ordered);
    for (const item of workspace.characters) if (selected.has(item.slug) && !included.has(item.slug)) { ordered.push(item.slug); included.add(item.slug); }
    return ordered;
  };
  const chooseAsset = useCallback(async (asset, preserveWeapon) => {
    if (!picker) return;
    setSaving(true);
    try {
      await assignRosterAssets(picker.character.id, gameId, picker.kind === "weapon" ? { weaponAssetPath: asset.storagePath, preserveWeapon, expectedRevision: picker.character.revision } : { characterAssetPath: asset.storagePath, expectedRevision: picker.character.revision });
      setPicker(null); await load(); notifyCharacterCatalogChanged(gameId); setMessage(`Đã lưu ${picker.kind === "weapon" ? "weapon" : "ảnh"} cho ${picker.character.name}.`);
    } catch (nextError) { setError(nextError); } finally { setSaving(false); }
  }, [gameId, load, picker]);
  const runSync = async () => { setSaving(true); setError(null); try { await triggerRosterAssetSync(gameId); await load(); notifyCharacterCatalogChanged(gameId); setMessage("Đã cập nhật danh sách ảnh từ Storage."); } catch (nextError) { setError(nextError); } finally { setSaving(false); } };
  const clearAsset = async () => {
    if (!picker?.character || !window.confirm("Bỏ ảnh đang gán? Ảnh vẫn được giữ trong thư viện.")) return;
    setSaving(true); setError(null); setMessage("");
    try {
      await assignRosterAssets(picker.character.id, gameId, { [picker.kind === "weapon" ? "weaponAssetPath" : "characterAssetPath"]: null, expectedRevision: picker.character.revision });
      setPicker(null); await load(); notifyCharacterCatalogChanged(gameId); setMessage("Đã bỏ ảnh đang gán.");
    } catch (nextError) { setError(nextError); } finally { setSaving(false); }
  };
  const uploadAsset = async (file) => {
    setSaving(true); setError(null); setMessage("");
    try {
      if (file.size > 1048576) throw new Error("Ảnh phải nhỏ hơn hoặc bằng 1 MB.");
      const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(new Error("Không đọc được ảnh.")); reader.readAsDataURL(file); });
      await uploadRosterAsset(gameId, { kind: picker.kind, name: file.name, type: file.type, data });
      await load(); setMessage(picker.character ? "Đã tải ảnh lên Supabase. Chọn ảnh để gán." : "Đã tải ảnh lên Supabase.");
    } catch (nextError) { setError(nextError); } finally { setSaving(false); }
  };
  const deleteAsset = async (asset) => {
    if (!window.confirm(`Xóa ảnh ${asset.displayName} khỏi Supabase? Các đường dẫn bên ngoài đến ảnh này sẽ ngừng hoạt động.`)) return;
    setSaving(true); setError(null); setMessage("");
    try { await deleteRosterAsset(gameId, asset.storagePath); await load(); setMessage("Đã xóa ảnh khỏi Supabase."); }
    catch (nextError) { setError(nextError); } finally { setSaving(false); }
  };
  const replaceAsset = async (asset, file) => {
    if (!window.confirm(`Thay nội dung ảnh ${asset.displayName}? Mọi nơi dùng đường dẫn này sẽ nhận ảnh mới. Ảnh cũ có thể còn hiển thị trong bộ nhớ đệm một thời gian.`)) return;
    setSaving(true); setError(null); setMessage("");
    try {
      if (file.size > 1048576) throw new Error("Ảnh phải nhỏ hơn hoặc bằng 1 MB.");
      const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(new Error("Không đọc được ảnh.")); reader.readAsDataURL(file); });
      await replaceRosterAsset(gameId, { storagePath: asset.storagePath, type: file.type, data });
      await load(); notifyCharacterCatalogChanged(gameId); setMessage("Đã thay tệp ảnh. Các nơi đang lưu ảnh cũ có thể cần thời gian cập nhật.");
    } catch (nextError) { setError(nextError); } finally { setSaving(false); }
  };
  if (!workspace && !error) return <div className="cc-admin-skeleton-list" role="status" aria-label="Đang tải Roster & Assets">{Array.from({ length: 7 }, (_, i) => <div className="cc-admin-skeleton-row" key={i}><span /><span /><span /></div>)}</div>;
  if (error && !workspace) return <StateMessage type="error" title="Không tải được Roster & Assets" description={error.message} action={<button type="button" className="cc-button-accent px-4 py-2" onClick={load}>Thử lại</button>} />;
  return (
    <section className="cc-roster-workspace" aria-busy={saving}>
      <header className="cc-roster-workspace__header"><div><h2>Roster & Assets</h2><p>Chọn roster chung Home/OBS, weapon signature và ảnh đã đồng bộ từ Supabase.</p></div><div className="cc-roster-sync"><span className={`cc-sync-state is-${workspace.sync.status}`}>{workspace.sync.status === "running" ? "Đang đồng bộ…" : workspace.sync.status === "failed" ? "Đồng bộ lỗi" : "Đã đồng bộ"}</span><span className="cc-roster-sync__provider">Supabase Storage</span></div></header>
      {error ? <p className="cc-roster-error" role="alert">{error.message}</p> : null}
      {workspace.sync.history?.length ? <details className="mt-4 text-sm text-zinc-300"><summary>Lịch sử đồng bộ ({workspace.sync.history.length})</summary><ol className="mt-2 space-y-1">{workspace.sync.history.map((job) => <li key={job.id}>{job.startedAt ? new Date(job.startedAt).toLocaleString("vi-VN") : "Không rõ thời gian"} · {job.status === "completed" ? "Hoàn tất" : job.status === "failed" ? "Lỗi" : job.status} · {job.provider || "Storage"}{job.summary?.failed ? ` · ${job.summary.failed} asset lỗi` : ""}</li>)}</ol></details> : null}
      {workspace.sync.status === "failed" ? <p className="cc-roster-error" role="alert">{workspace.sync.message || "Không thể quét thư viện ảnh. Bấm Đồng bộ ngay để thử lại."}</p> : null}
      {message ? <p role="status" className="text-sm text-emerald-300">{message}</p> : null}
      <p className="text-sm text-zinc-400">{workspace.characters.length} nhân vật · {workspace.assets.filter((asset) => asset.kind === "character").length} ảnh nhân vật · {workspace.assets.filter((asset) => asset.kind === "weapon").length} weapon trong thư viện</p>
      <div className="cc-roster-management-grid" aria-label="Khối quản lý Roster và hình ảnh">
        <section className="cc-roster-management-card cc-roster-management-card--roster">
          <div className="cc-roster-management-card__eyebrow">01 · ROSTER HOME / OBS</div><h3>Chỉnh danh sách hiển thị</h3><p>Roster này dùng chung cho trang Home và overlay OBS.</p>
          <div className="cc-roster-management-card__metrics"><div><strong>{visibleCount}</strong><span>đang hiển thị</span></div><div><strong>{Math.max(0, workspace.characters.length - visibleCount)}</strong><span>đang ẩn</span></div></div>
          <div className="cc-roster-management-card__actions"><button type="button" className="cc-setting-action" onClick={() => setViewState((current) => ({ ...current, filter: "visible" }))}>Mở roster đang hiện</button><button type="button" className="cc-setting-action" disabled={saving || !visibleCount || sortMode} onClick={() => { setViewState((current) => ({ ...current, filter: "all", query: "" })); setCheckedIds(new Set()); setRosterDraft(workspace.rosterOrder?.length ? workspace.rosterOrder : workspace.characters.filter((item) => item.rosterVisible).map((item) => item.slug)); setSortMode(true); }}>Sắp xếp roster</button></div>
        </section>
        <section className="cc-roster-management-card cc-roster-management-card--character">
          <div className="cc-roster-management-card__eyebrow">02 · ẢNH NHÂN VẬT</div><h3>Thư viện chân dung</h3><p>Gán ảnh nhân vật đã đồng bộ hoặc lọc các hồ sơ cần kiểm tra.</p>
          <div className="cc-roster-management-card__metrics"><div><strong>{imageMetrics.characterReady}/{workspace.characters.length}</strong><span>ảnh đang dùng tốt</span></div><div className={imageMetrics.characterNeedsAttention ? "has-issues" : ""}><strong>{imageMetrics.characterNeedsAttention}</strong><span>thiếu / lỗi</span></div></div>
          <div className="cc-roster-management-card__actions"><button type="button" className="cc-setting-action" onClick={() => setViewState((current) => ({ ...current, filter: "character-image" }))}>Lọc ảnh cần xử lý</button><button type="button" className="cc-setting-action" onClick={() => setPicker({ kind: "character" })}>Quản lý ảnh</button></div>
        </section>
        <section className="cc-roster-management-card cc-roster-management-card--weapon">
          <div className="cc-roster-management-card__eyebrow">03 · ẢNH WEAPON</div><h3>Signature &amp; hình ảnh</h3><p>Kiểm tra liên kết weapon và ảnh đại diện của từng trang bị.</p>
          <div className="cc-roster-management-card__metrics"><div><strong>{imageMetrics.weaponReady}/{imageMetrics.weaponLinked}</strong><span>ảnh / weapon đã gán</span></div><div className={imageMetrics.weaponNeedsAttention ? "has-issues" : ""}><strong>{imageMetrics.weaponNeedsAttention}</strong><span>thiếu / lỗi</span></div></div>
          <div className="cc-roster-management-card__actions"><button type="button" className="cc-setting-action" onClick={() => setViewState((current) => ({ ...current, filter: "weapon-image" }))}>Sửa ảnh cần xử lý</button><button type="button" className="cc-setting-action" onClick={() => setPicker({ kind: "weapon" })}>Quản lý ảnh</button></div>
        </section>
      </div>
      {!sortMode ? <div className="cc-roster-toolbar"><input className="cc-input" value={query} onChange={(event) => setViewState((current) => ({ ...current, query: event.target.value }))} placeholder="Tìm nhân vật, weapon hoặc asset…" /> <div className="cc-roster-filters">{FILTERS.map(([id, label]) => <button type="button" key={id} className={filter === id ? "is-active" : ""} onClick={() => setViewState((current) => ({ ...current, filter: id }))}>{label} <small>{counts[id] || 0}</small></button>)}</div></div> : <p className="cc-roster-sort-hint">Đang sắp xếp {rosterDraft.length} nhân vật trong roster đã xuất bản.</p>}
      {sortMode ? <div className="cc-roster-sort-bar"><div><strong>Sắp xếp roster Home / OBS</strong><span>Kéo thẻ, hoặc dùng nút Lên/Xuống. Thứ tự mới chỉ áp dụng sau khi lưu.</span></div><div><button type="button" className="cc-setting-action" disabled={saving} onClick={cancelRosterSort}>Hủy</button><button type="button" className="cc-setting-action cc-setting-action--primary" disabled={saving || !rosterOrderChanged} onClick={saveRosterSort}>{saving ? "Đang lưu…" : "Lưu thứ tự"}</button></div></div> : null}
      <div className={`cc-roster-controlbar${sortMode ? " is-sort-mode" : ""}`} aria-label="Đồng bộ assets và thao tác roster">
        <div className="cc-roster-controlbar__sync"><span className={`cc-sync-state is-${workspace.sync.status}`}>{workspace.sync.status === "running" ? "Đang đồng bộ assets…" : workspace.sync.status === "failed" ? "Lần đồng bộ lỗi" : "Assets đã đồng bộ"}</span><button type="button" className="cc-setting-action" onClick={load} disabled={saving}>Tải lại</button><button type="button" className="cc-setting-action cc-setting-action--primary" onClick={runSync} disabled={saving || workspace.sync.status === "running"}>{workspace.sync.status === "running" ? "Đang quét…" : "Đồng bộ assets"}</button></div>
        {!sortMode ? <div className="cc-roster-controlbar__bulk"><span className="cc-roster-controlbar__selected">{checkedIds.size} đã chọn</span><button type="button" className="cc-setting-action" disabled={saving || !rows.length} onClick={() => setCheckedIds((current) => { const next = new Set(current); if (allRowsSelected) rows.forEach((item) => next.delete(item.id)); else rows.forEach((item) => next.add(item.id)); return next; })}>{allRowsSelected ? "Bỏ chọn kết quả" : `Chọn ${rows.length} kết quả`}</button><button type="button" className="cc-setting-action" disabled={saving || !checkedIds.size} onClick={() => setBulkPreview({ visible: true, items: workspace.characters.filter((item) => checkedIds.has(item.id)) })}>Hiện trên Home / OBS</button><button type="button" className="cc-setting-action" disabled={saving || !checkedIds.size} onClick={() => setBulkPreview({ visible: false, items: workspace.characters.filter((item) => checkedIds.has(item.id)) })}>Ẩn khỏi Home / OBS</button>{checkedIds.size ? <button type="button" className="cc-setting-action" disabled={saving} onClick={() => setCheckedIds(new Set())}>Bỏ chọn</button> : null}</div> : <p className="cc-roster-controlbar__sort-note">Đang sắp xếp thứ tự đã xuất bản. Đồng bộ assets vẫn khả dụng.</p>}
      </div>
      <div className="cc-character-card-grid cc-roster-character-grid" role="list" aria-label="Roster nhân vật">
        {orderedRosterRows.map((character, index) => <RosterCharacterCard key={character.id} character={character} checked={checkedIds.has(character.id)} onCheck={(id) => setCheckedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; })} saving={saving} onVisible={toggleVisible} onPick={(item, kind) => setPicker({ character: item, kind })} sortMode={sortMode} position={index} total={orderedRosterRows.length} onMove={moveRosterEntry} />)}
      </div>
      {!orderedRosterRows.length ? <StateMessage type="empty" title={sortMode ? "Roster đang trống" : "Không có nhân vật phù hợp"} description={sortMode ? "Thêm nhân vật vào roster trước khi sắp xếp." : "Thử bỏ bộ lọc hoặc đổi từ khóa tìm kiếm."} compact /> : null}
      <AssetPicker key={picker ? `${picker.character?.id || "library"}:${picker.kind}` : "closed"} open={Boolean(picker)} target={picker} assets={workspace.assets} saving={saving} error={error} message={message} onClose={() => { if (!saving) { setPicker(null); setError(null); setMessage(""); } }} onChoose={chooseAsset} onClear={clearAsset} onUpload={uploadAsset} onReplace={replaceAsset} onDelete={deleteAsset} />
      <Dialog open={Boolean(bulkPreview)} onClose={() => { if (!saving) setBulkPreview(null); }} title="Xem trước thay đổi roster" description={`${bulkPreview?.visible ? "Hiện" : "Ẩn"} ${bulkPreview?.items.length || 0} nhân vật trên Home và OBS cho mọi người.`}>
        <div className="my-4 max-h-64 overflow-auto text-sm">{bulkPreview?.items.map((item) => <p key={item.id} className="py-1">{item.name}{!item.active && bulkPreview.visible ? " — đang ngưng hoạt động, cần bật lại trong danh mục" : ""}</p>)}</div>
        <div className="flex gap-3"><button type="button" className="cc-setting-action" disabled={saving} onClick={() => setBulkPreview(null)}>Hủy</button><button type="button" className="cc-setting-action cc-setting-action--primary" disabled={saving} onClick={() => { const ids = new Set(bulkPreview.items.map((item) => item.id)); saveSelection(selectionInCurrentOrder(ids, bulkPreview.visible)); }}>{saving ? "Đang lưu…" : "Xuất bản roster"}</button></div>
      </Dialog>
    </section>
  );
}
