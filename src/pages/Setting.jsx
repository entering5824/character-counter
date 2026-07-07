import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { useParams } from "react-router-dom";
import { useSelectedCharacters } from "../lib/hooks.js";
import {
  createGameCatalog,
  getDefaultEquipmentIdForCharacter,
  getDefaultEquipmentForCharacter,
  getEquipment,
  setCharacterEquipmentMapping,
} from "../lib/constants.js";
import { useGame } from "../lib/gameContext.jsx";
import { patchEquipmentLinks } from "../lib/stateApi.js";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import EmptyState from "../components/EmptyState.jsx";
import GameSwitcher from "../components/GameSwitcher.jsx";
import SyncStatusBadge from "../components/SyncStatusBadge.jsx";
import CachedImage from "../components/CachedImage.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import ShinyText from "../components/ShinyText.jsx";

export default function Setting() {
  const { game } = useParams();
  const { gameId: contextGameId, setGameId } = useGame();
  const gameId = game;
  const catalog = createGameCatalog(gameId);
  const availableCharacters = catalog.availableCharacters;
  const defaultSelected = catalog.defaultSelected;
  const equipmentOptions = getEquipment(gameId).filter((item) => item.id);
  const [selected, setSelected] = useSelectedCharacters(gameId);
  const [query, setQuery] = useState("");
  const [showOnlySelected, setShowOnlySelected] = useState(false);
  const [bulkChecked, setBulkChecked] = useState([]);
  const [bulkScope, setBulkScope] = useState("visible");
  const [bulkEquipmentId, setBulkEquipmentId] = useState("");
  const [mappingDraft, setMappingDraft] = useState({});
  const [savingMapping, setSavingMapping] = useState(false);
  const [mappingDirty, setMappingDirty] = useState(false);
  const [confirmResetMapping, setConfirmResetMapping] = useState(false);
  const mappingImportRef = useRef(null);
  const latestMappingRef = useRef(mappingDraft);
  const mappingDirtyRef = useRef(false);
  const toast = useToast();

  useEffect(() => {
    if (contextGameId !== gameId) setGameId(gameId);
  }, [contextGameId, gameId, setGameId]);

  useEffect(() => {
    const next = {};
    for (const character of availableCharacters) {
      next[character.name] = getDefaultEquipmentIdForCharacter(gameId, character.name) || "";
    }
    setMappingDraft(next);
    setMappingDirty(false);
    setBulkChecked([]);
  }, [availableCharacters, gameId]);

  useEffect(() => {
    latestMappingRef.current = mappingDraft;
    mappingDirtyRef.current = mappingDirty;
  }, [mappingDraft, mappingDirty]);

  useEffect(() => () => {
    if (mappingDirtyRef.current) {
      patchEquipmentLinks(gameId, latestMappingRef.current).catch(() => {});
    }
  }, [gameId]);

  useEffect(() => {
    if (!mappingDirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    const timer = window.setTimeout(async () => {
      setSavingMapping(true);
      try {
        await patchEquipmentLinks(gameId, mappingDraft);
        setCharacterEquipmentMapping(gameId, mappingDraft);
        setMappingDirty(false);
        toast({ body: "Đã tự động lưu liên kết trang bị.", uniqueID: "mapping-autosave" });
      } catch {
        toast({ body: "Không thể tự động lưu liên kết trang bị. Thay đổi vẫn đang chờ.", type: "error", uniqueID: "mapping-autosave" });
      } finally {
        setSavingMapping(false);
      }
    }, 650);
    return () => { window.clearTimeout(timer); window.removeEventListener("beforeunload", warn); };
  }, [gameId, mappingDirty, mappingDraft, toast]);

  const toggle = (name) => {
    const willSelect = !selected.includes(name);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return Array.from(next);
    });
    toast({ body: `${willSelect ? "Đã chọn" : "Đã bỏ chọn"} ${name}. Đang đồng bộ thay đổi…`, uniqueID: "setting-syncing" });
  };

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return availableCharacters.filter((c) => {
      if (showOnlySelected && !selectedSet.has(c.name)) return false;
      if (!q) return true;
      const equipment = getDefaultEquipmentForCharacter(gameId, c.name);
      return c.name.toLowerCase().includes(q) || equipment?.label?.toLowerCase().includes(q);
    });
  }, [availableCharacters, gameId, query, selectedSet, showOnlySelected]);

  const standardChars = useMemo(() => filtered.filter((c) => defaultSelected.includes(c.name)), [defaultSelected, filtered]);
  const limitedChars = useMemo(() => filtered.filter((c) => !defaultSelected.includes(c.name)), [defaultSelected, filtered]);
  const allStandardChars = useMemo(() => availableCharacters.filter((c) => defaultSelected.includes(c.name)), [availableCharacters, defaultSelected]);
  const allLimitedChars = useMemo(() => availableCharacters.filter((c) => !defaultSelected.includes(c.name)), [availableCharacters, defaultSelected]);
  const mappingIssues = useMemo(() => availableCharacters.filter((c) => !mappingDraft[c.name]).map((c) => c.name), [availableCharacters, mappingDraft]);
  const bulkCheckedSet = useMemo(() => new Set(bulkChecked), [bulkChecked]);

  const getBulkTargetNames = (scope = bulkScope) => {
    if (scope === "checked") return bulkChecked.filter((name) => availableCharacters.some((c) => c.name === name));
    if (scope === "tracked") return selected;
    if (scope === "limited") return allLimitedChars.map((c) => c.name);
    if (scope === "standard") return allStandardChars.map((c) => c.name);
    if (scope === "missing") return mappingIssues;
    return filtered.map((c) => c.name);
  };

  const selectMany = (names) => {
    const uniqueNames = Array.from(new Set(names)).filter(Boolean);
    setSelected((prev) => Array.from(new Set([...prev, ...uniqueNames])));
    toast({ body: `Đã thêm ${uniqueNames.length} nhân vật vào danh sách theo dõi.`, uniqueID: "setting-bulk" });
  };

  const clearMany = (names) => {
    const remove = new Set(names);
    setSelected((prev) => prev.filter((name) => !remove.has(name)));
    toast({ body: `Đã bỏ chọn ${remove.size} nhân vật.`, uniqueID: "setting-bulk" });
  };

  const toggleBulkChecked = (name) => {
    setBulkChecked((prev) => prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]);
  };

  const replaceBulkChecked = (names) => {
    setBulkChecked(Array.from(new Set(names)).filter(Boolean));
  };

  const applyBulkMapping = (mode) => {
    const names = Array.from(new Set(getBulkTargetNames())).filter(Boolean);
    if (!names.length) {
      toast({ body: "Không có nhân vật nào khớp phạm vi hàng loạt hiện tại.", type: "error", uniqueID: "mapping-bulk" });
      return;
    }
    if (mode === "assign" && !bulkEquipmentId) {
      toast({ body: "Chọn trang bị trước khi gán hàng loạt.", type: "error", uniqueID: "mapping-bulk" });
      return;
    }
    setMappingDraft((prev) => {
      const next = { ...prev };
      for (const name of names) {
        if (mode === "clear") next[name] = "";
        else if (mode === "default") next[name] = getDefaultEquipmentIdForCharacter(gameId, name) || "";
        else next[name] = bulkEquipmentId;
      }
      return next;
    });
    setMappingDirty(true);
    const actionLabel = mode === "clear" ? "xóa liên kết" : mode === "default" ? "khôi phục liên kết mặc định" : "gán trang bị";
    toast({ body: `Đã ${actionLabel} cho ${names.length} nhân vật.`, uniqueID: "mapping-bulk" });
  };

  const exportMapping = () => {
    const payload = { version: 1, game: gameId, exportedAt: new Date().toISOString(), mapping: mappingDraft };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `equipment-mapping-${gameId}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const importMapping = async (file) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const mapping = data?.mapping && typeof data.mapping === "object" ? data.mapping : data;
      const allowed = new Set(equipmentOptions.map((item) => item.id));
      const next = { ...mappingDraft };
      for (const character of availableCharacters) {
        const value = String(mapping?.[character.name] || "").trim();
        next[character.name] = allowed.has(value) ? value : "";
      }
      setMappingDraft(next);
      setMappingDirty(true);
      toast({ body: "Đã nhập liên kết trang bị. Hệ thống đang tự động lưu.", uniqueID: "mapping-import" });
    } catch {
      toast({ body: "File liên kết trang bị không hợp lệ.", type: "error", uniqueID: "mapping-import" });
    }
  };

  const resetMappingDefaults = () => {
    const next = {};
    for (const character of availableCharacters) next[character.name] = getDefaultEquipmentIdForCharacter(gameId, character.name) || "";
    setMappingDraft(next);
    setMappingDirty(true);
    setConfirmResetMapping(false);
    toast({ body: "Đã khôi phục liên kết mặc định. Hệ thống đang tự động lưu.", uniqueID: "mapping-reset" });
  };

  const bulkScopeOptions = [
    ["visible", `Đang hiện (${filtered.length})`],
    ["checked", `Đã tick (${bulkChecked.length})`],
    ["tracked", `Đang theo dõi (${selected.length})`],
    ["limited", `Rarity giới hạn (${allLimitedChars.length})`],
    ["standard", `Rarity thường (${allStandardChars.length})`],
    ["missing", `Thiếu liên kết (${mappingIssues.length})`],
  ];

  const renderGrid = (chars) => (
    <div className="cc-settings-grid cc-density-grid">
      {chars.map((c) => {
        const checked = selectedSet.has(c.name);
        const isLimited = !defaultSelected.includes(c.name);
        const bulkCheckedForCard = bulkCheckedSet.has(c.name);
        const equipmentId = mappingDraft[c.name] ?? "";
        const equipment = equipmentOptions.find((item) => item.id === equipmentId) || getDefaultEquipmentForCharacter(gameId, c.name);
        return (
          <Card key={c.name} variant={isLimited ? "limited" : "standard"} className={["cc-character-card p-4", checked ? "is-selected" : ""].join(" ")}>
            <label className={["cc-bulk-card-check", bulkCheckedForCard ? "is-active" : ""].join(" ")} aria-label={`Tick cho thao tác hàng loạt: ${c.name}`}>
              <input type="checkbox" checked={bulkCheckedForCard} onChange={() => toggleBulkChecked(c.name)} />
              <span aria-hidden="true">{bulkCheckedForCard ? "✓" : "+"}</span>
            </label>

            <div className="flex w-full flex-col items-center gap-2 pt-2">
              <CachedImage src={c.image} alt="" className="h-16 w-16 rounded-full border border-white/[0.08] bg-white/[0.04] object-cover p-1 shadow-[0_14px_34px_rgba(0,0,0,.26)]" loading="lazy" />
              {isLimited ? (
                <ShinyText
                  text={c.name}
                  className="line-clamp-2 text-center text-[13px] font-extrabold cc-rare-name"
                  color="var(--cc-game-accent)"
                  shineColor="var(--cc-game-accent-2)"
                  speed={4.8}
                  delay={1.2}
                  spread={120}
                />
              ) : (
                <span className="line-clamp-2 text-center text-[13px] font-extrabold text-white/90">{c.name}</span>
              )}
              <button type="button" className={["cc-follow-toggle", checked ? "is-active" : ""].join(" ")} onClick={() => toggle(c.name)}>{checked ? "Đang theo dõi" : "Chọn theo dõi"}</button>
            </div>

            <div className="mt-4 w-full border-t border-white/[0.06] pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="block text-[11px] font-black uppercase tracking-[0.12em] text-zinc-500">{catalog.config.equipmentLabel}</label>
                <span className="rounded-full border border-white/[0.06] px-2 py-0.5 text-[10px] font-black text-zinc-500">{isLimited ? "Giới hạn" : "Thường"}</span>
              </div>
              <div className="flex min-h-11 w-full items-center gap-2 rounded-2xl border border-white/[0.065] bg-white/[0.025] px-3 py-2 text-sm">
                {equipment?.image ? <CachedImage src={equipment.image} alt="" className="h-7 w-7 rounded-lg bg-black/30 object-contain" loading="lazy" /> : <span className="h-7 w-7 rounded-lg border border-dashed border-zinc-700 bg-black/20" aria-hidden="true" />}
                <div className="min-w-0 flex-1 truncate text-[12px] font-bold text-zinc-200">{equipment?.label || "Chưa liên kết"}</div>
              </div>
              <details className="mt-2 rounded-xl border border-white/[0.055] bg-white/[0.02] px-3 py-2">
                <summary className="cursor-pointer list-none text-[11px] font-black uppercase tracking-[0.1em] text-zinc-500 hover:text-zinc-300">Sửa riêng</summary>
                <select
                  value={equipmentId}
                  onChange={(event) => { setMappingDraft((prev) => ({ ...prev, [c.name]: event.target.value })); setMappingDirty(true); }}
                  className="cc-select mt-2"
                  aria-label={`Liên kết ${catalog.config.equipmentLabel} cho ${c.name}`}
                >
                  <option value="">Chưa liên kết</option>
                  {equipmentOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </details>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <>
    <PageLayout
      title="Cài đặt"
      subtitle={`Chọn nhân vật, thao tác hàng loạt và liên kết trang bị · ${catalog.config.label}`}
      actions={(
        <>
          <GameSwitcher value={gameId} routeBase="/setting" compact />
          <Button onClick={() => window.dispatchEvent(new CustomEvent("cc:open-obs-help"))} label="Hướng dẫn" />
        </>
      )}
    >
      <div className="cc-panel-strong relative mb-6 overflow-hidden rounded-[28px] p-6 max-md:p-5">
        <div className="cc-subtle-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="cc-pill mb-4">{catalog.config.label}</div>
            <h1 className="text-[clamp(28px,3.5vw,46px)] font-black leading-none tracking-[-0.055em] text-white">Trung tâm cài đặt</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
              Chọn nhân vật theo nhóm, tick hàng loạt và liên kết {catalog.config.equipmentLabel.toLowerCase()} theo rarity để không phải xử lý dropdown từng dòng.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 max-sm:w-full">
            {[["Đã chọn", selected.length], ["Đang hiện", filtered.length], ["Thiếu liên kết", mappingIssues.length]].map(([label, value]) => (
              <div key={label} className="cc-stat-tile min-w-24 px-4 py-3">
                <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">{label}</div>
                <div className="cc-stat-number mt-1 text-2xl font-black text-white">{value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {availableCharacters.length === 0 ? (
        <EmptyState
          type="empty"
          title={`Chưa có dữ liệu cho ${catalog.config.label}`}
          description={`Bổ sung ảnh cho ${gameId} trong repository VeriAsStat, sau đó chạy trình tạo danh sách.`}
        />
      ) : (
        <>
          <div className="cc-panel sticky top-[var(--cc-header-height)] z-20 mb-6 space-y-4 rounded-[24px] p-4 max-md:static">
            <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] pb-3">
              <div className="min-w-[220px] flex-1">
                <TextInput label="Tìm nhân vật" value={query} onChange={setQuery} placeholder="Tìm nhân vật hoặc trang bị..." hasClear width="100%" />
              </div>
              <Switch label="Chỉ hiện đã chọn" value={showOnlySelected} onChange={setShowOnlySelected} />
              <SyncStatusBadge />
              <span className={`text-xs font-semibold ${mappingDirty ? "text-amber-200" : savingMapping ? "text-cyan-200" : "text-emerald-200"}`}>{mappingDirty ? "Có thay đổi chưa lưu" : savingMapping ? "Đang lưu liên kết…" : "Liên kết đã lưu"}</span>
            </div>

            <div className="grid grid-cols-[minmax(180px,260px)_1fr] gap-3 border-b border-white/[0.06] pb-3 max-lg:grid-cols-1" aria-label="Thao tác hàng loạt">
              <div>
                <label htmlFor="setting-bulk-scope" className="mb-1 block text-[10px] font-black uppercase tracking-[0.12em] text-zinc-500">Phạm vi hàng loạt</label>
                <select id="setting-bulk-scope" className="cc-select" value={bulkScope} onChange={(event) => setBulkScope(event.target.value)}>
                  {bulkScopeOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 min-[880px]:grid-cols-4">
                <Button label="Tick đang hiện" onClick={() => replaceBulkChecked(filtered.map((c) => c.name))} />
                <Button label="Tick giới hạn" onClick={() => replaceBulkChecked(allLimitedChars.map((c) => c.name))} />
                <Button label="Tick thường" onClick={() => replaceBulkChecked(allStandardChars.map((c) => c.name))} />
                <Button label="Bỏ tick" onClick={() => replaceBulkChecked([])} />
                <Button label="Chọn theo dõi" onClick={() => selectMany(getBulkTargetNames())} />
                <Button label="Bỏ theo dõi" onClick={() => clearMany(getBulkTargetNames())} />
                <Button label="Khôi phục liên kết" onClick={() => setConfirmResetMapping(true)} />
                <Button label="Xuất liên kết" onClick={exportMapping} />
              </div>
            </div>

            <div className="grid grid-cols-[minmax(220px,1fr)_auto_auto_auto_auto] items-end gap-2 max-lg:grid-cols-2 max-sm:grid-cols-1" aria-label="Liên kết hàng loạt theo rarity">
              <div>
                <label htmlFor="setting-bulk-equipment" className="mb-1 block text-[10px] font-black uppercase tracking-[0.12em] text-zinc-500">Gán {catalog.config.equipmentLabel} hàng loạt</label>
                <select id="setting-bulk-equipment" className="cc-select" value={bulkEquipmentId} onChange={(event) => setBulkEquipmentId(event.target.value)}>
                  <option value="">Chọn {catalog.config.equipmentLabel.toLowerCase()} để gán…</option>
                  {equipmentOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </div>
              <Button label="Gán phạm vi" onClick={() => applyBulkMapping("assign")} />
              <Button label="Mặc định" onClick={() => applyBulkMapping("default")} />
              <Button label="Xóa liên kết" onClick={() => applyBulkMapping("clear")} />
              <Button label="Nhập liên kết" onClick={() => mappingImportRef.current?.click()} />
              <input ref={mappingImportRef} type="file" accept="application/json" className="hidden" aria-label="Nhập file liên kết trang bị JSON" onChange={(e) => importMapping(e.target.files?.[0])} />
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-zinc-400">
              <span>Phạm vi hiện tại:</span><span className="font-mono text-zinc-200">{getBulkTargetNames().length}</span><span className="text-zinc-700">|</span><span>Đã tick:</span><span className="font-mono text-zinc-200">{bulkChecked.length}</span><span className="text-zinc-700">|</span><span>Giới hạn:</span><span className="font-mono text-zinc-200">{allLimitedChars.length}</span><span className="text-zinc-700">|</span><span>Thường:</span><span className="font-mono text-zinc-200">{allStandardChars.length}</span>
            </div>
          </div>

          {mappingIssues.length ? (
            <button type="button" className="mb-5 w-full rounded-[22px] border border-amber-400/25 bg-amber-500/10 p-4 text-left text-sm font-bold text-amber-100 hover:bg-amber-500/15" onClick={() => { setQuery(mappingIssues[0] || ""); setShowOnlySelected(false); setBulkScope("missing"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              Còn {mappingIssues.length} nhân vật chưa có liên kết trang bị. Ví dụ: {mappingIssues.slice(0, 6).join(", ")}. Bấm để lọc tới mục đầu tiên và chuyển phạm vi hàng loạt sang “Thiếu liên kết”.
            </button>
          ) : null}

          <div className="space-y-6">
            <div>
              <SectionTitle className="mb-2">Nhân vật giới hạn</SectionTitle>
              {limitedChars.length ? renderGrid(limitedChars) : (
                <EmptyState type="empty" title="Không có nhân vật giới hạn" description="Không có nhân vật giới hạn khớp bộ lọc hiện tại." compact />
              )}
            </div>
            <div>
              <SectionTitle className="mb-2">Nhân vật thường</SectionTitle>
              {standardChars.length ? renderGrid(standardChars) : (
                <EmptyState type="empty" title="Không có nhân vật thường" description="Không có nhân vật thường khớp bộ lọc hiện tại." compact />
              )}
            </div>
          </div>
        </>
      )}
    </PageLayout>
    <ConfirmDialog
      open={confirmResetMapping}
      title="Khôi phục toàn bộ liên kết mặc định?"
      body="Liên kết hiện tại sẽ bị thay thế và tự động đồng bộ lên server. Hành động này không thể hoàn tác tự động."
      confirmLabel="Khôi phục liên kết"
      cancelLabel="Giữ nguyên"
      onCancel={() => setConfirmResetMapping(false)}
      onConfirm={resetMappingDefaults}
    />
    </>
  );
}
