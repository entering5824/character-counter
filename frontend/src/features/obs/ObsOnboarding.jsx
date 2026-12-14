import { translate } from "../../shared/i18n/language.js";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Dialog from "@/shared/components/Dialog.jsx";
import { buildObsPath } from "./obsUrl.js";

const ONBOARDING_VERSION = "v2-single-pool";
function getStorageKey(username) {
  return `obs-onboarding:${ONBOARDING_VERSION}:${username || "user"}`;
}

function OverlayIllustration() {
  return (
    <div className="cc-onboarding-visual" aria-hidden="true">
      <div className="cc-onboarding-visual__screen">
        <div className="cc-onboarding-visual__bar" />
        <div className="cc-onboarding-visual__overlay">
          <span>WIN</span>
          <strong>12</strong>
          <span>LOSE</span>
          <strong>04</strong>
        </div>
        <div className="cc-onboarding-visual__dock">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}

export default function ObsOnboarding({ gameId, gameLabel, username, autoOpen = false }) {
  const storageKey = getStorageKey(username);
  const [motion, setMotion] = useState("full");
  const [layout, setLayout] = useState("classic");
  const [isOpen, setIsOpen] = useState(false);
  const completedRef = useRef(null);
  const [copyStatus, setCopyStatus] = useState("");
  const [copyContext, setCopyContext] = useState("");
  const closeRef = useRef(null);
  const copyRequestRef = useRef(0);
  const complete = useCallback(() => {
    copyRequestRef.current += 1;
    completedRef.current = storageKey;
    try { localStorage.setItem(storageKey, "complete"); } catch { /* Storage may be blocked. */ }
    setIsOpen(false);
    setCopyStatus("");
  }, [storageKey]);

  useEffect(() => {
    const open = () => {
      copyRequestRef.current += 1;
      setCopyStatus("");
      completedRef.current = null;
      try { localStorage.removeItem(storageKey); } catch { /* Storage may be blocked. */ }
      setIsOpen(true);
    };
    window.addEventListener("cc:open-obs-help", open);
    return () => window.removeEventListener("cc:open-obs-help", open);
  }, [storageKey]);

  useEffect(() => {
    if (!autoOpen || completedRef.current === storageKey) return undefined;
    try { if (localStorage.getItem(storageKey) === "complete") return undefined; } catch { /* Storage may be blocked. */ }
    const timer = window.setTimeout(() => {
      if (completedRef.current !== storageKey) setIsOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [autoOpen, storageKey]);

  const obsPath = buildObsPath(gameId, { owner: username }, { layout, animate: motion === "full" ? undefined : motion });
  const obsUrl = `${window.location.origin}${obsPath}`;

  if (copyContext !== obsUrl) {
    setCopyContext(obsUrl);
    setCopyStatus("");
  }

  useLayoutEffect(() => () => { copyRequestRef.current += 1; }, [obsUrl, storageKey]);

  const copyObsUrl = async () => {
    const request = ++copyRequestRef.current;
    setCopyStatus("");
    try {
      await navigator.clipboard.writeText(obsUrl);
      if (request === copyRequestRef.current) setCopyStatus(translate("Đã sao chép URL overlay."));
    } catch {
      if (request === copyRequestRef.current) setCopyStatus(translate("Không thể sao chép tự động. Hãy chọn và sao chép URL bên trên."));
    }
  };

  return (
    <Dialog open={isOpen} onClose={complete} initialFocusRef={closeRef} labelledBy="obs-onboarding-title" describedBy="obs-onboarding-description" backdropClassName="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/85 px-4 py-8 backdrop-blur-md" panelClassName="cc-onboarding-panel w-full max-w-4xl overflow-hidden rounded-3xl border shadow-[0_0_60px_rgba(56,189,248,0.18)]">
        <div className="grid gap-px bg-white/10 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="bg-[var(--cc-bg-elevated)] p-7 sm:p-8">
            <div className="mb-5 text-xs font-bold uppercase tracking-[.06em] text-zinc-400">Overlay OBS</div>
            <h2 id="obs-onboarding-title" className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              {translate("Thiết lập overlay trong 2 bước")}
            </h2>
            <p id="obs-onboarding-description" className="mt-3 text-sm leading-6 text-[var(--cc-text-secondary)]">
              {translate("Mỗi tài khoản chỉ có một bộ dữ liệu mặc định. Bạn chỉ cần chọn game, sao chép URL overlay và dán vào OBS.")}
            </p>
            <OverlayIllustration />
          </div>

          <div className="grid bg-[var(--cc-bg-base)] sm:grid-cols-2 lg:grid-cols-1">
            <section className="cc-onboarding-step p-6">
              <div className="cc-onboarding-step__index">01</div>
              <h3 className="font-black text-white">{translate("Sao chép URL overlay")}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--cc-text-secondary)]">
                {gameLabel}
              </p>
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={translate("Kiểu overlay")}>
                {["classic", "compact"].map(value => (
                  <button key={value} type="button" aria-pressed={layout === value} onClick={() => setLayout(value)}
                    className="rounded-lg border border-white/20 px-3 py-2 text-sm font-bold text-white aria-pressed:border-sky-300 aria-pressed:bg-sky-400/20">
                    {value === "classic" ? translate("Nguyên bản") : translate("Gọn · Trong suốt")}
                  </button>
                ))}
              </div>
              <label className="mt-3 flex items-center gap-3 text-sm font-semibold text-white">
                {translate("Hiệu ứng OBS")}
                <select value={motion} onChange={event => setMotion(event.target.value)}
                  className="rounded-lg border border-white/20 bg-zinc-900 px-3 py-2">
                  <option value="full">{translate("Đầy đủ")}</option>
                  <option value="light">{translate("Nhẹ")}</option>
                  <option value="0">{translate("Tắt")}</option>
                </select>
              </label>
              <div className="cc-onboarding-url mt-4 break-all rounded-2xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 font-mono text-xs">
                {obsUrl}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={copyObsUrl} className="cc-button-accent rounded-xl px-4 py-2 text-sm font-black">
                  {translate("Sao chép URL")}
                </button>
              </div>
              <div className="cc-copy-status mt-2 min-h-4 text-xs font-bold" role="status" aria-live="polite">{copyStatus}</div>
            </section>

            <section className="cc-onboarding-step p-6">
              <div className="cc-onboarding-step__index is-violet">02</div>
              <h3 className="font-black text-white">{translate("Dán vào OBS Browser Source")}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--cc-text-secondary)]">
                {layout === "compact"
                  ? translate("Đặt Browser Source ở 1920×1080 rồi kéo góc để thu nhỏ trong OBS. Overlay tự chia hàng theo đội hình.")
                  : translate("Tạo Browser Source ở 1920×1080, dán URL và để overlay tự co theo canvas. Overlay tự điều chỉnh theo kích thước nguồn và số nhân vật.")}
              </p>
              <Link to={obsPath} target="_blank" rel="noopener noreferrer" onClick={complete} className="cc-onboarding-link mt-5 inline-flex text-sm font-black hover:text-white">
                {translate("Xem overlay ở tab mới →")}
              </Link>
            </section>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 bg-[var(--cc-bg-elevated)] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-[var(--cc-text-muted)]">{translate("Mở lại hướng dẫn trong mục Công cụ trên bảng đếm.")}</p>
          <button ref={closeRef} type="button" onClick={complete} className="cc-button-minimal rounded-xl px-6 py-3 text-sm font-black text-white">
            {translate("Vào trang chủ")}
          </button>
        </div>
    </Dialog>
  );
}
