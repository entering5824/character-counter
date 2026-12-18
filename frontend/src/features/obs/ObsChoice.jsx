import { useState } from "react";
import Dialog from "@/shared/components/Dialog.jsx";
import { translate } from "@/shared/i18n/language.js";
import { buildObsPath } from "./obsUrl.js";
import { Copy } from "lucide-react";
import { getDefaultEquipmentForCharacter } from "@/shared/lib/games/catalog.js";
import BroadcastOverlay from "./BroadcastOverlay.jsx";
import CompactOverlay from "./CompactOverlay.jsx";
import "./ObsScreen.css";
import "./ObsChoice.css";

export default function ObsChoice({ gameId, gameLabel, username, limited, standard, onCopied }) {
  const storageKey = `obs-layout-choice:v1:${username.toLowerCase()}`;
  const [open, setOpen] = useState(() => {
    try { return localStorage.getItem(storageKey) !== "seen"; } catch { return true; }
  });
  const [fallbackUrl, setFallbackUrl] = useState("");

  function close() {
    try { localStorage.setItem(storageKey, "seen"); } catch { /* The choice remains dismissed for this session. */ }
    setOpen(false);
  }

  async function choose(layout) {
    const url = `${window.location.origin}${buildObsPath(gameId, { owner: username }, { layout })}`;
    try {
      await navigator.clipboard.writeText(url);
      close();
      onCopied();
    } catch {
      setFallbackUrl(url);
    }
  }

  if (!open) return null;
  const preview = {
    game: gameId, limited: limited.slice(0, 2), standard: standard.slice(0, 6),
    scores: { win: 12, lose: 4 }, rate: 75, options: { stats: true, engines: true },
    resolveEquipment: character => character.equipment?.slug
      ? { ...character.equipment, id: character.equipment.slug, label: character.equipment.name }
      : getDefaultEquipmentForCharacter(gameId, character.slug || character.name),
    connection: "live", status: "LIVE", description: "",
  };
  const choices = [
    { layout: "classic", sample: <BroadcastOverlay {...preview} />, name: translate("Nguyên bản"),
      detail: translate("Khung và nền theo chủ đề game giúp bộ đếm nổi bật.") },
    { layout: "compact", sample: <CompactOverlay {...preview} />, name: translate("Gọn · Trong suốt"),
      detail: translate("Nền trong suốt để bạn vẫn thấy game giữa các biểu tượng.") },
    { layout: "compact-limited", sample: <CompactOverlay {...preview} standard={[]} options={{ ...preview.options, limitedOnly: true }} />, name: translate("Gọn · Chỉ Limited"),
      detail: translate("Chỉ hiển thị Limited, trang bị và thống kê; ẩn hàng Standard.") },
    { layout: "compact-columns", sample: <CompactOverlay {...preview} standard={[]} options={{ ...preview.options, columnar: true }} />, name: translate("Gọn · 2 cột"),
      detail: translate("Cột trái là thống kê dọc, cột phải là Limited và trang bị xếp dọc.") },
  ];
  return (
    <Dialog open={open} onClose={close} panelClassName="obs-choice" title={translate("Chọn overlay OBS")}
      description={translate("Chọn một mẫu để sao chép liên kết cho {}.", gameLabel)}>
      <div className="obs-choice-grid">
        {choices.map(({ layout, sample, name, detail }) => (
          <button type="button" className="obs-choice-card" key={layout} onClick={() => choose(layout)}>
            <span className="obs-choice-preview" aria-hidden="true">{sample}</span>
            <strong>{name}</strong>
            <span className="obs-choice-detail">{detail}</span>
            <span className="obs-choice-copy"><Copy size={15} aria-hidden="true" />{translate("Sao chép liên kết")}</span>
          </button>
        ))}
      </div>
      {fallbackUrl ? <div className="mt-4"><p className="text-sm text-slate-300">{translate("Không thể sao chép tự động. Hãy chọn và sao chép URL bên dưới.")}</p><input className="mt-2 w-full rounded-lg border border-white/20 bg-black/30 p-2 text-sm text-white" aria-label={translate("URL overlay")} readOnly value={fallbackUrl} onFocus={event => event.target.select()} /></div> : null}
      <button type="button" className="obs-choice-dismiss" onClick={close}>{translate("Bỏ qua")}</button>
    </Dialog>
  );
}
