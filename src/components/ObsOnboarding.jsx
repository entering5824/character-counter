import { useState } from "react";
import { Link } from "react-router-dom";
import { buildObsPath } from "../lib/obsUrl.js";

const ONBOARDING_VERSION = "v1";

function getStorageKey(username) {
  return `obs-onboarding:${ONBOARDING_VERSION}:${username || "user"}`;
}

export default function ObsOnboarding({ gameId, gameLabel, username, poolId, canConfigure }) {
  const storageKey = getStorageKey(username);
  const [isOpen, setIsOpen] = useState(() => localStorage.getItem(storageKey) !== "complete");
  const [copyStatus, setCopyStatus] = useState("");

  if (!isOpen) return null;

  const obsPath = buildObsPath(gameId, { owner: username, poolId });

  const complete = () => {
    localStorage.setItem(storageKey, "complete");
    setIsOpen(false);
  };

  const copyObsUrl = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${obsPath}`);
      setCopyStatus("Đã sao chép URL");
    } catch {
      setCopyStatus("Không thể sao chép tự động");
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/85 px-4 py-8 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="obs-onboarding-title">
      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-sky-400/35 bg-[linear-gradient(145deg,rgba(8,15,29,0.98),rgba(12,10,28,0.98))] shadow-[0_0_60px_rgba(56,189,248,0.18)]">
        <div className="border-b border-white/10 px-6 py-6 sm:px-8">
          <div className="mb-2 font-mono text-xs font-black uppercase tracking-[0.2em] text-sky-300">OBS Pull Tracker</div>
          <h2 id="obs-onboarding-title" className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            Thiết lập overlay đầu tiên
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
            Ba bước để đưa bộ đếm {gameLabel} lên OBS. Dữ liệu trên dashboard và overlay sẽ tự đồng bộ.
          </p>
        </div>

        <div className="grid gap-px bg-white/10 md:grid-cols-3">
          <section className="bg-[#090f1d] p-6">
            <div className="mb-4 grid h-9 w-9 place-items-center border border-sky-400/45 bg-sky-400/10 font-mono text-sm font-black text-sky-200">01</div>
            <h3 className="font-black text-white">Chọn game và nhân vật</h3>
            <p className="mt-2 text-sm leading-6 text-white/55">
              Kiểm tra game hiện tại, sau đó chọn các target muốn theo dõi trước khi mở Browser Source.
            </p>
            {canConfigure ? (
              <Link to={`/setting/${gameId}`} onClick={complete} className="mt-5 inline-flex text-sm font-black text-sky-300 hover:text-sky-200">
                Mở Settings →
              </Link>
            ) : (
              <div className="mt-5 text-xs font-bold text-white/35">Admin quản lý danh sách target.</div>
            )}
          </section>

          <section className="bg-[#090f1d] p-6">
            <div className="mb-4 grid h-9 w-9 place-items-center border border-violet-400/45 bg-violet-400/10 font-mono text-sm font-black text-violet-200">02</div>
            <h3 className="font-black text-white">Thêm Browser Source</h3>
            <p className="mt-2 text-sm leading-6 text-white/55">
              Dán URL preset vào OBS. Preset wide là điểm bắt đầu an toàn cho canvas 16:9.
            </p>
            <button type="button" onClick={copyObsUrl} className="mt-5 rounded-xl border border-violet-400/35 bg-violet-500/10 px-4 py-2 text-sm font-black text-violet-100 hover:bg-violet-500/20">
              Sao chép preset wide
            </button>
            <div className="mt-2 min-h-4 text-xs font-bold text-emerald-300" aria-live="polite">{copyStatus}</div>
          </section>

          <section className="bg-[#090f1d] p-6">
            <div className="mb-4 grid h-9 w-9 place-items-center border border-emerald-400/45 bg-emerald-400/10 font-mono text-sm font-black text-emerald-200">03</div>
            <h3 className="font-black text-white">Chọn mode theo khung</h3>
            <p className="mt-2 text-sm leading-6 text-white/55">
              Wide cho 16:9, compact cho khung vừa, sidebar cho cột dọc và mini cho chiều ngang 100–300px.
            </p>
            <Link to={obsPath} onClick={complete} className="mt-5 inline-flex text-sm font-black text-emerald-300 hover:text-emerald-200">
              Xem overlay →
            </Link>
          </section>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="text-xs text-white/40">Màn hình này chỉ xuất hiện một lần cho tài khoản hiện tại.</p>
          <button type="button" onClick={complete} className="rounded-xl bg-sky-500 px-6 py-3 text-sm font-black text-white shadow-[0_10px_30px_rgba(14,165,233,0.22)] hover:bg-sky-400">
            Vào dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
