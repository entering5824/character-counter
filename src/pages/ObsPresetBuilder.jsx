import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import GameSwitcher from "../components/GameSwitcher.jsx";
import { useAuth } from "../lib/useAuth.js";
import { useGame } from "../lib/gameContext.jsx";
import { buildObsPath } from "../lib/obsUrl.js";
import { deleteObsPreset, readObsPresets, saveObsPreset } from "../lib/localFeatures.js";
import {
  OBS_MODES,
  OBS_PRESET_MARKETPLACE,
  OBS_THEMES,
  exportObsPresetPack,
  mergeObsPresetLists,
  normalizeObsPreset,
  parseObsPresetPack,
  toMarketplacePreset,
  validateObsPreset,
} from "../lib/obsPresets.js";
import {
  deleteMarketplacePreset,
  deleteObsPresetRemote,
  fetchMarketplacePresets,
  fetchObsPresets,
  reviewMarketplacePreset,
  saveMarketplacePreset,
  saveObsPresetRemote,
} from "../lib/stateApi.js";

const PREVIEW_SIZES = [
  { id: "wide", label: "1920×280", width: 1920, height: 280 },
  { id: "720p", label: "1280×360", width: 1280, height: 360 },
  { id: "vertical", label: "540×820", width: 540, height: 520 },
];

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function FieldLabel({ children }) {
  return <label className="block text-xs font-black uppercase tracking-[0.12em] text-white/55">{children}</label>;
}

function StatusPill({ children, tone = "zinc" }) {
  const toneClass = tone === "ok"
    ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
    : tone === "warn"
      ? "border-amber-400/30 bg-amber-500/10 text-amber-100"
      : "border-zinc-700 bg-black/20 text-white/55";
  return <span className={`rounded-full border px-2.5 py-1 text-[11px] font-black ${toneClass}`}>{children}</span>;
}

export default function ObsPresetBuilder() {
  const { game } = useParams();
  const [searchParams] = useSearchParams();
  const { user, isAdmin } = useAuth();
  const { gameConfig } = useGame();
  const focusCharacter = searchParams.get("focus") || "";
  const storageScope = useMemo(() => ({ owner: user?.username, game }), [game, user?.username]);
  const [presets, setPresets] = useState(() => readObsPresets(storageScope).map(normalizeObsPreset));
  const [marketplace, setMarketplace] = useState(() => OBS_PRESET_MARKETPLACE.map(normalizeObsPreset));
  const [draft, setDraft] = useState(() => normalizeObsPreset({ name: "Preset OBS chính" }));
  const [previewSize, setPreviewSize] = useState("wide");
  const [message, setMessage] = useState("");
  const [syncMode, setSyncMode] = useState("local");
  const [loading, setLoading] = useState(true);
  const importRef = useRef(null);

  const issues = validateObsPreset(draft);
  const obsPath = buildObsPath(game, { owner: user?.username }, draft);
  const fullUrl = `${window.location.origin}${obsPath}`;
  const selectedPreview = PREVIEW_SIZES.find((item) => item.id === previewSize) || PREVIEW_SIZES[0];
  const previewFrameKey = `${previewSize}:${obsPath}`;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [remotePresets, remoteMarketplace] = await Promise.all([
          fetchObsPresets(game),
          fetchMarketplacePresets(game, isAdmin),
        ]);
        if (cancelled) return;
        const nextPresets = mergeObsPresetLists(readObsPresets(storageScope), remotePresets?.presets || []);
        setPresets(nextPresets);
        const nextMarketplace = mergeObsPresetLists(OBS_PRESET_MARKETPLACE, remoteMarketplace?.presets || []);
        setMarketplace(nextMarketplace);
        setSyncMode("server");
        setMessage("Preset đã đồng bộ từ server.");
      } catch {
        if (cancelled) return;
        setPresets(readObsPresets(storageScope).map(normalizeObsPreset));
        setMarketplace(OBS_PRESET_MARKETPLACE.map(normalizeObsPreset));
        setSyncMode("local");
        setMessage("Không kết nối được server preset, đang dùng bản local.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [game, isAdmin, storageScope]);

  const updateDraft = (patch) => setDraft((current) => normalizeObsPreset({ ...current, ...patch, id: current.id }));

  const save = async () => {
    if (issues.length) {
      setMessage(issues.join(" "));
      return;
    }
    const next = saveObsPreset(storageScope, { ...draft, url: obsPath });
    setPresets(next.map(normalizeObsPreset));
    try {
      const saved = await saveObsPresetRemote(game, { ...draft, url: obsPath });
      setPresets(mergeObsPresetLists(next, [saved.preset]));
      setSyncMode("server");
      setMessage("Đã lưu preset lên server.");
    } catch {
      setSyncMode("local");
      setMessage("Đã lưu bản local. Server chưa nhận preset này.");
    }
  };

  const copy = async (value = fullUrl) => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Đã sao chép URL preset.");
    } catch {
      setMessage("Không thể sao chép tự động. Hãy sao chép thủ công URL trong khung xem trước.");
    }
  };

  const exportPack = () => {
    downloadJson(`obs-preset-pack-${game}-${new Date().toISOString().slice(0, 10)}.json`, exportObsPresetPack(storageScope, presets));
    setMessage("Đã xuất gói preset.");
  };

  const importPack = async (file) => {
    if (!file) return;
    try {
      const imported = await file.text().then(parseObsPresetPack);
      let merged = presets;
      for (const preset of imported) {
        merged = saveObsPreset(storageScope, preset);
        try { await saveObsPresetRemote(game, preset); } catch { /* local fallback */ }
      }
      setPresets(mergeObsPresetLists(merged, imported));
      setMessage(`Đã nhập ${imported.length} preset.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể nhập preset.");
    }
  };

  const removePreset = async (preset) => {
    const next = deleteObsPreset(storageScope, preset.id).map(normalizeObsPreset);
    setPresets(next);
    try {
      await deleteObsPresetRemote(game, preset.id);
      setMessage("Đã xóa preset khỏi server.");
    } catch {
      setMessage("Đã xóa preset local. Server có thể vẫn còn bản cũ.");
    }
  };

  const publishMarketplace = async (preset) => {
    const marketPreset = toMarketplacePreset(preset, user?.username || "admin");
    try {
      const saved = await saveMarketplacePreset(game, marketPreset);
      setMarketplace(mergeObsPresetLists([saved.preset], marketplace));
      setMessage("Đã gửi preset vào marketplace ở trạng thái chờ duyệt.");
    } catch {
      setMessage("Không thể công khai lên marketplace. Kiểm tra quyền admin hoặc server.");
    }
  };

  const archiveMarketplace = async (preset) => {
    try {
      await deleteMarketplacePreset(game, preset.id);
      setMarketplace(marketplace.filter((item) => item.id !== preset.id));
      setMessage("Đã gỡ preset khỏi marketplace server.");
    } catch {
      setMessage("Không thể gỡ preset marketplace.");
    }
  };

  const reviewMarketplace = async (preset, status) => {
    try {
      await reviewMarketplacePreset(preset.id, { status, reviewNote: status === "published" ? "Approved from builder" : "Updated from builder" });
      setMarketplace((items) => items.map((item) => (item.id === preset.id ? { ...item, status } : item)));
      setMessage(status === "published" ? "Đã duyệt preset marketplace." : "Đã cập nhật trạng thái marketplace.");
    } catch {
      setMessage("Không thể duyệt preset marketplace.");
    }
  };

  return (
    <PageLayout
      title="Preset Overlay OBS"
      subtitle={`Trình dựng preset · ${gameConfig.label}`}
      backTo="/"
      backLabel="← Trang chủ"
      actions={<GameSwitcher value={game} routeBase="/obs-builder" compact />}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusPill tone={syncMode === "server" ? "ok" : "warn"}>{syncMode === "server" ? "Đồng bộ server" : "Bản local dự phòng"}</StatusPill>
        <StatusPill>{loading ? "Đang tải preset…" : `${presets.length} preset đã lưu`}</StatusPill>
        <StatusPill>{marketplace.length} preset marketplace</StatusPill>
      </div>

      {focusCharacter ? (
        <Card className="mb-5 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto min-w-0">
              <div className="text-xs font-black uppercase tracking-[0.14em] text-white/45">Ngữ cảnh từ chi tiết nhân vật</div>
              <div className="truncate text-sm font-black text-white">Đang xem overlay cho {focusCharacter}</div>
            </div>
            <button
              type="button"
              className="cc-button-accent rounded-full px-3 py-1.5 text-xs font-black text-white"
              onClick={() => updateDraft({ title: focusCharacter })}
            >
              Dùng làm tiêu đề
            </button>
            <Link
              to={`/character/${game}/${encodeURIComponent(focusCharacter)}`}
              className="cc-button-minimal rounded-full px-3 py-1.5 text-xs font-black text-white/75 hover:text-white"
            >
              ← Quay lại nhân vật
            </Link>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-[400px_minmax(0,1fr)] gap-5 max-[1040px]:grid-cols-1">
        <Card className="p-5">
          <div className="mb-4 text-sm font-black uppercase tracking-[0.14em] text-white/55">Cấu hình preset</div>
          <div className="space-y-4">
            <TextInput label="Tên preset" value={draft.name} onChange={(value) => updateDraft({ name: value })} width="100%" />
            <TextInput label="Tiêu đề overlay" value={draft.title} onChange={(value) => updateDraft({ title: value })} width="100%" />
            <TextInput label="Credit" value={draft.credit} onChange={(value) => updateDraft({ credit: value })} width="100%" />

            <FieldLabel>Chế độ</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              {OBS_MODES.map((item) => (
                <button key={item} type="button" onClick={() => updateDraft({ mode: item })} className={`rounded-xl border px-3 py-2 text-sm font-black ${draft.mode === item ? "border-sky-300 bg-sky-400/15 text-sky-100" : "border-zinc-800 bg-black/20 text-white/60"}`}>{item}</button>
              ))}
            </div>

            <FieldLabel>Giao diện</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              {OBS_THEMES.map((item) => (
                <button key={item.id} type="button" onClick={() => updateDraft({ theme: item.id })} className={`rounded-xl border px-3 py-2 text-left text-sm font-black ${draft.theme === item.id ? "border-violet-300 bg-violet-400/15 text-violet-100" : "border-zinc-800 bg-black/20 text-white/60"}`}>
                  <span className="block">{item.label}</span>
                  <span className="block text-[11px] font-bold normal-case text-white/42">{item.description}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <TextInput label="Tỷ lệ" value={draft.scale} onChange={(value) => updateDraft({ scale: value })} width="100%" />
              <TextInput label="Khoảng cách" value={draft.gap} onChange={(value) => updateDraft({ gap: value })} width="100%" />
            </div>

            <div className="grid gap-2 text-sm font-bold text-white/70">
              {[
                ["stats", "Hiện thống kê", draft.stats],
                ["engines", `Hiện ${gameConfig.equipmentLabel}`, draft.engines],
                ["animate", "Bật animation", draft.animate],
              ].map(([id, label, checked]) => (
                <label key={id} className="flex items-center justify-between rounded-xl border border-zinc-800 bg-black/20 px-3 py-2">
                  <span>{label}</span>
                  <input type="checkbox" checked={checked} onChange={(e) => updateDraft({ [id]: e.target.checked })} />
                </label>
              ))}
            </div>

            {issues.length ? <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-100">{issues.join(" ")}</div> : null}

            <div className="grid gap-2">
              <Button label="Lưu preset" variant="primary" onClick={save} />
              <Button label="Sao chép URL" onClick={() => copy()} />
              <div className="grid grid-cols-2 gap-2">
                <Button label="Xuất gói" onClick={exportPack} isDisabled={!presets.length} />
                <Button label="Nhập gói" onClick={() => importRef.current?.click()} />
              </div>
              <input ref={importRef} type="file" accept="application/json" className="hidden" aria-label="Nhập gói preset OBS JSON" onChange={(e) => importPack(e.target.files?.[0])} />
              <div className="min-h-5 text-xs font-bold text-emerald-300">{message}</div>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="sticky top-[calc(var(--cc-header-height)+12px)] overflow-hidden p-0 max-[1040px]:static">
            <div className="border-b border-violet-200/10 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="mr-auto">
                  <div className="text-sm font-black uppercase tracking-[0.14em] text-white/55">Xem trước trực tiếp</div>
                  <div className="mt-1 text-xs font-semibold text-white/40">Iframe cập nhật ngay khi chỉnh chế độ, giao diện, tỷ lệ, khoảng cách, tiêu đề hoặc credit.</div>
                </div>
                {PREVIEW_SIZES.map((item) => (
                  <button key={item.id} type="button" className={`rounded-lg border px-2 py-1 text-[11px] font-black ${previewSize === item.id ? "border-sky-300/60 text-sky-100" : "border-zinc-800 text-white/45"}`} onClick={() => setPreviewSize(item.id)}>{item.label}</button>
                ))}
              </div>
              <div className="mt-2 break-all rounded-xl border border-sky-300/10 bg-sky-400/5 px-3 py-2 font-mono text-xs text-sky-200">{fullUrl}</div>
            </div>
            <div className="cc-preview-frame-shell" style={{ height: selectedPreview.height + 28 }}>
              <iframe
                key={previewFrameKey}
                title="Xem trước overlay OBS"
                src={obsPath}
                className="border-0 bg-transparent"
                style={{ width: "100%", maxWidth: selectedPreview.width, height: selectedPreview.height }}
              />
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-black uppercase tracking-[0.14em] text-white/55">Marketplace preset</div>
                <div className="text-xs text-white/42">Preset mẫu và preset đã công khai từ server.</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 max-[720px]:grid-cols-1">
              {marketplace.map((preset) => (
                <div key={preset.id} className="rounded-2xl border border-violet-200/10 bg-black/20 p-4 text-left transition hover:border-sky-300/45 hover:bg-sky-500/10">
                  <button type="button" className="block w-full text-left" onClick={() => setDraft(normalizeObsPreset({ ...preset, id: draft.id }))}>
                    <div className="text-sm font-black text-white">{preset.name}</div>
                    <div className="mt-1 text-xs text-white/45">{preset.mode} · {preset.theme} · {(preset.tags || []).join(" / ")}</div>
                    {preset.author ? <div className="mt-1 text-xs text-white/35">Tác giả: {preset.author}</div> : null}
                    {preset.status ? <div className="mt-2 inline-flex rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.1em] text-white/45">{preset.status}</div> : null}
                  </button>
                  {isAdmin && !OBS_PRESET_MARKETPLACE.some((item) => item.id === preset.id) ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {preset.status !== "published" ? <button type="button" className="rounded-lg border border-emerald-400/30 px-3 py-1.5 text-xs font-black text-emerald-200" onClick={() => reviewMarketplace(preset, "published")}>Duyệt</button> : null}
                      {preset.status !== "rejected" ? <button type="button" className="rounded-lg border border-amber-400/30 px-3 py-1.5 text-xs font-black text-amber-100" onClick={() => reviewMarketplace(preset, "rejected")}>Từ chối</button> : null}
                      <button type="button" className="rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs font-black text-rose-200" onClick={() => archiveMarketplace(preset)}>Gỡ khỏi marketplace</button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 text-sm font-black uppercase tracking-[0.14em] text-white/55">Preset đã lưu</div>
            {presets.length === 0 ? <div className="text-sm text-white/50">Chưa có preset.</div> : null}
            <div className="grid gap-2">
              {presets.map((preset) => (
                <div key={preset.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-black/20 p-3">
                  <div className="min-w-[180px] flex-1">
                    <div className="truncate text-sm font-black text-white">{preset.name}</div>
                    <div className="text-xs text-white/45">{preset.mode} · {preset.theme} · tỷ lệ {preset.scale} · khoảng cách {preset.gap}</div>
                  </div>
                  <button type="button" className="rounded-lg border border-violet-400/30 px-3 py-1.5 text-xs font-black text-violet-200" onClick={() => setDraft(normalizeObsPreset(preset))}>Sửa</button>
                  <button type="button" className="rounded-lg border border-sky-400/30 px-3 py-1.5 text-xs font-black text-sky-200" onClick={() => copy(`${window.location.origin}${buildObsPath(game, { owner: user?.username }, preset)}`)}>Sao chép</button>
                  {isAdmin ? <button type="button" className="rounded-lg border border-emerald-400/30 px-3 py-1.5 text-xs font-black text-emerald-200" onClick={() => publishMarketplace(preset)}>Công khai</button> : null}
                  <button type="button" className="rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs font-black text-rose-200" onClick={() => removePreset(preset)}>Xóa</button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </PageLayout>
  );
}
