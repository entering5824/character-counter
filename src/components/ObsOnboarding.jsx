import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { buildObsPath } from "../lib/obsUrl.js";

const ONBOARDING_VERSION = "v2-single-pool";
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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

export default function ObsOnboarding({ gameId, gameLabel, username, canConfigure }) {
  const storageKey = getStorageKey(username);
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(storageKey) !== "complete");
  const [copyStatus, setCopyStatus] = useState("");
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const complete = useCallback(() => {
    localStorage.setItem(storageKey, "complete");
    setIsOpen(false);
  }, [storageKey]);

  useEffect(() => {
    const open = () => {
      localStorage.removeItem(storageKey);
      setIsOpen(true);
    };
    window.addEventListener("cc:open-obs-help", open);
    return () => window.removeEventListener("cc:open-obs-help", open);
  }, [storageKey]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    window.setTimeout(() => closeRef.current?.focus(), 0);

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        complete();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...(panelRef.current?.querySelectorAll(FOCUSABLE) ?? [])];
      if (!items.length) return;
      const first = items[0];
      const last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [complete, isOpen]);

  if (!isOpen) return null;

  const obsPath = buildObsPath(gameId, { owner: username });

  const copyObsUrl = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${obsPath}`);
      setCopyStatus("Đã sao chép URL overlay.");
    } catch {
      setCopyStatus("Không thể sao chép tự động. Hãy sao chép URL trong trình duyệt.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/85 px-4 py-8 backdrop-blur-md"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) complete(); }}
    >
      <div
        ref={panelRef}
        className="cc-onboarding-panel w-full max-w-4xl overflow-hidden rounded-3xl border shadow-[0_0_60px_rgba(56,189,248,0.18)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="obs-onboarding-title"
        aria-describedby="obs-onboarding-description"
      >
        <div className="grid gap-px bg-white/10 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="bg-[var(--cc-bg-elevated)] p-7 sm:p-8">
            <div className="cc-pill mb-5">Overlay OBS</div>
            <h2 id="obs-onboarding-title" className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              Thiết lập overlay trong 2 bước
            </h2>
            <p id="obs-onboarding-description" className="mt-3 text-sm leading-6 text-[var(--cc-text-secondary)]">
              Mỗi tài khoản chỉ có một bộ dữ liệu mặc định. Bạn chỉ cần chọn game, sao chép URL overlay và dán vào OBS.
            </p>
            <OverlayIllustration />
          </div>

          <div className="grid bg-[var(--cc-bg-base)] sm:grid-cols-2 lg:grid-cols-1">
            <section className="cc-onboarding-step p-6">
              <div className="cc-onboarding-step__index">01</div>
              <h3 className="font-black text-white">Sao chép URL overlay</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--cc-text-secondary)]">
                URL đã gắn game {gameLabel}. Không còn bước chọn phạm vi dữ liệu hay chọn nhân vật theo dõi.
              </p>
              <div className="mt-4 break-all rounded-2xl border border-white/[0.08] bg-white/[0.035] px-3 py-2 font-mono text-xs text-cyan-100">
                {obsPath}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={copyObsUrl} className="cc-button-accent rounded-xl px-4 py-2 text-sm font-black">
                  Sao chép URL
                </button>
                {canConfigure ? (
                  <Link to={`/obs-builder/${gameId}`} onClick={complete} className="cc-button-minimal rounded-xl px-4 py-2 text-sm font-black text-white">
                    Mở trình tạo preset
                  </Link>
                ) : null}
              </div>
              <div className="mt-2 min-h-4 text-xs font-bold text-emerald-300" role="status" aria-live="polite">{copyStatus}</div>
            </section>

            <section className="cc-onboarding-step p-6">
              <div className="cc-onboarding-step__index is-violet">02</div>
              <h3 className="font-black text-white">Dán vào OBS Browser Source</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--cc-text-secondary)]">
                Tạo Browser Source, dán URL, đặt kích thước theo canvas. Overlay sẽ đồng bộ với bộ đếm trên trang chủ.
              </p>
              <Link to={obsPath} onClick={complete} className="mt-5 inline-flex text-sm font-black text-cyan-200 hover:text-white">
                Xem overlay →
              </Link>
            </section>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 bg-[var(--cc-bg-elevated)] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-[var(--cc-text-muted)]">Có thể mở lại hướng dẫn bằng nút trợ giúp ở thanh trên hoặc trong phần cài đặt.</p>
          <button ref={closeRef} type="button" onClick={complete} className="cc-button-minimal rounded-xl px-6 py-3 text-sm font-black text-white">
            Vào trang chủ
          </button>
        </div>
      </div>
    </div>
  );
}
