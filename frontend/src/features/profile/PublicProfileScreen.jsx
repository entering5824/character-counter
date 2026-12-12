import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PageLayout from "@/features/shell/PageLayout.jsx";
import Card from "@/shared/components/Card.jsx";
import SectionTitle from "@/shared/components/SectionTitle.jsx";
import StateMessage from "@/shared/components/StateMessage.jsx";
import { fetchPublicProfile } from "@/shared/api/publicApi.js";
import { getGameConfig, isGameId } from "@/shared/lib/games/registry.js";
import { getGameAccentStyle, getGameUiMeta } from "@/shared/lib/games/ui.js";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { useToast } from "@astryxdesign/core/Toast";

const SCORE_SYSTEM_KEYS = new Set(["win", "lose", "noDoi", "noBa", "standardHistory", "limitedHistory"]);
const NUMBER_FORMAT = new Intl.NumberFormat("vi-VN");
const formatNumber = (value) => NUMBER_FORMAT.format(Number(value) || 0);

function ProfileMetricCard({ label, value, caption, gameId, featured = false, help }) {
  const { getAppearance } = useGame();
  const appearance = getAppearance(gameId);
  return (
    <Card className={["cc-game-stat-card p-5", featured ? "cc-game-stat-card--featured" : ""].join(" ")} style={getGameAccentStyle(gameId, appearance.mode)}>
      <SectionTitle><span title={help}>{label}<span className="ml-1 text-xs text-white/35" aria-hidden="true">ⓘ</span></span></SectionTitle>
      <div className="cc-stat-number text-4xl font-black text-white">{value}</div>
      {caption ? <div className="mt-2 text-xs font-semibold text-white/55">{caption}</div> : null}
    </Card>
  );
}

function ProfileSkeleton() {
  return <div className="cc-profile-skeleton" role="status" aria-live="polite" aria-label="Đang tải hồ sơ"><div className="cc-profile-skeleton__hero" /><div className="cc-profile-skeleton__metrics">{Array.from({ length: 7 }, (_, index) => <div key={index} />)}</div></div>;
}

export default function PublicProfileScreen() {
  const { owner, game: gameId } = useParams();
  const { getAppearance } = useGame();
  const appearance = getAppearance(gameId);
  const gameConfig = getGameConfig(gameId);
  const gameMeta = getGameUiMeta(gameId);
  const [profile, setProfile] = useState({ owner: null, gameId: null, state: null, status: isGameId(gameId) ? "loading" : "unsupported" });
  const toast = useToast();
  const isCurrentRequest = profile.owner === owner && profile.gameId === gameId;
  const state = isCurrentRequest ? profile.state : null;
  const status = !isGameId(gameId) ? "unsupported" : (isCurrentRequest ? profile.status : "loading");

  useEffect(() => {
    const title = isGameId(gameId) ? `${owner} · ${gameConfig.label} | Character Counter` : "Game không được hỗ trợ | Character Counter";
    const description = isGameId(gameId)
      ? `Hồ sơ công khai của ${owner} trong ${gameConfig.label}. Xem hoạt động và thành tích toàn thời gian.`
      : "Đường dẫn hồ sơ đang yêu cầu một game chưa được hỗ trợ.";
    document.title = title;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    meta.content = description;
    for (const [property, content] of [["og:title", title], ["og:description", description], ["twitter:title", title], ["twitter:description", description]]) {
      let tag = document.querySelector(`meta[property="${property}"]`) || document.querySelector(`meta[name="${property}"]`);
      if (!tag) { tag = document.createElement("meta"); tag.setAttribute(property.startsWith("og:") ? "property" : "name", property); document.head.appendChild(tag); }
      tag.content = content;
    }
    return () => { document.title = "Character Counter"; };
  }, [gameConfig.label, gameId, owner]);

  useEffect(() => {
    if (!isGameId(gameId)) return undefined;
    let active = true;
    fetchPublicProfile(owner, gameId)
      .then((data) => {
        if (!active) return;
        const scores = data?.main?.scores ?? {};
        const hasData = Object.entries(scores).some(([key, value]) => !key.endsWith("History") && Number(value) > 0);
        setProfile({ owner, gameId, state: data, status: data && hasData ? "ready" : "empty" });
      })
      .catch((error) => {
        if (active) setProfile({ owner, gameId, state: null, status: error?.status === 404 ? "not-found" : "error" });
      });
    return () => { active = false; };
  }, [gameId, owner]);

  const metrics = useMemo(() => {
    const scores = state?.main?.scores ?? {};
    const win = Number(scores.win ?? 0);
    const lose = Number(scores.lose ?? 0);
    const noDoi = Number(scores.noDoi ?? 0);
    const noBa = Number(scores.noBa ?? 0);
    const total = win + lose;
    const characterTotal = Object.entries(scores)
      .filter(([key]) => !SCORE_SYSTEM_KEYS.has(key) && !key.startsWith("eq:"))
      .reduce((sum, [, value]) => sum + Number(value || 0), 0);
    return { win, lose, noDoi, noBa, total, rate: total ? Math.round((win / total) * 100) : 0, characterTotal };
  }, [state]);

  const [copyStatus, setCopyStatus] = useState("idle");
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus("success");
      toast({ body: "Đã sao chép liên kết hồ sơ.", uniqueID: "profile-copy" });
    } catch {
      setCopyStatus("error");
      toast({ body: "Không thể sao chép liên kết. Hãy thử sao chép URL trên trình duyệt.", type: "error", uniqueID: "profile-copy" });
    }
  };

  const shareProfile = async () => {
    const shareData = { title: `Hồ sơ ${owner}`, text: `Hồ sơ Character Counter của ${owner}`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else await copyLink();
      if (navigator.share) { setCopyStatus("success"); toast({ body: "Đã mở bảng chia sẻ.", uniqueID: "profile-share" }); }
    } catch (error) {
      if (error?.name !== "AbortError") { setCopyStatus("error"); toast({ body: "Không thể chia sẻ liên kết hồ sơ.", type: "error", uniqueID: "profile-share" }); }
    }
  };

  return (
    <PageLayout
      publicPage
      gameId={gameId}
      title={`Hồ sơ ${owner}`}
      subtitle={`Hồ sơ công khai · ${gameConfig.label}`}
      backTo="/showcase"
      backLabel="Showcase"
      actions={<div className="flex flex-wrap items-center gap-2"><button type="button" className="cc-setting-action" onClick={copyLink}>Sao chép liên kết</button><button type="button" className="cc-setting-action cc-setting-action--primary" onClick={shareProfile}>Chia sẻ hồ sơ</button>{copyStatus !== "idle" ? <span className={copyStatus === "success" ? "text-xs text-emerald-300" : "text-xs text-rose-300"} role="status" aria-live="polite">{copyStatus === "success" ? "Đã sẵn sàng để chia sẻ" : "Không thể sao chép liên kết"}</span> : null}</div>}
    >
      {status === "loading" ? (
        <ProfileSkeleton />
      ) : null}

      {status === "error" ? (
        <StateMessage type="error" title="Không thể tải hồ sơ" description="Hồ sơ có thể chưa công khai hoặc server đang tạm thời không phản hồi." />
      ) : null}

      {status === "unsupported" ? <StateMessage type="error" title="Game chưa được hỗ trợ" description="Liên kết này đang chỉ định một game không tồn tại hoặc chưa được bật." action={<Link to="/showcase" className="cc-button-accent rounded-full px-4 py-2 text-sm font-bold">Về Showcase</Link>} /> : null}
      {status === "not-found" ? <StateMessage type="empty" title="Không tìm thấy hồ sơ" description={`Không có hồ sơ công khai của “${owner}” trong ${gameConfig.label}. Kiểm tra lại tên người dùng hoặc game.`} action={<Link to="/showcase" className="cc-button-accent rounded-full px-4 py-2 text-sm font-bold">Về Showcase</Link>} /> : null}

      {status === "empty" ? (
        <StateMessage type="empty" title="Hồ sơ chưa có dữ liệu" description={`Khi người dùng bắt đầu ghi nhận bộ đếm ${gameConfig.label}, các chỉ số công khai sẽ xuất hiện ở đây.`} />
      ) : null}

      {status === "ready" && state ? (
        <div className="cc-profile-surface space-y-6" style={getGameAccentStyle(gameId, appearance.mode)}>
          <div className="cc-public-hero cc-panel-strong relative overflow-hidden rounded-[var(--cc-radius-card)] p-6">
            <div className="cc-subtle-grid pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative flex flex-wrap items-end justify-between gap-5">
              <div>
                <div className="mb-4 text-xs font-bold uppercase tracking-[.06em] text-zinc-400">{gameConfig.label} · {gameMeta.label}</div>
                <h1 className="text-[clamp(28px,3.8vw,48px)] font-black leading-none tracking-[-0.06em] text-white">{owner}</h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
                  Thành tích toàn thời gian của {owner} trong {gameConfig.label}.
                </p>
              </div>
              <div className="grid h-16 w-16 place-items-center rounded-3xl border border-white/10 bg-white/[0.045] text-2xl font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,.06)]" aria-hidden="true">
                {gameMeta.mark}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 max-[840px]:grid-cols-2 max-[560px]:grid-cols-1">
            <ProfileMetricCard gameId={gameId} featured label="Tổng trận" value={formatNumber(metrics.total)} caption="Toàn thời gian · Thắng + thua" help="Tổng số trận đã ghi nhận trong toàn bộ thời gian công khai." />
            <ProfileMetricCard gameId={gameId} label="Tỷ lệ thắng" value={`${metrics.rate}%`} caption={`${formatNumber(metrics.win)}/${formatNumber(metrics.total)} trận thắng`} help="Tỷ lệ thắng trên tổng số trận đã ghi nhận." />
            <ProfileMetricCard gameId={gameId} label="Lượt thắng" value={formatNumber(metrics.win)} caption="Toàn thời gian" help="Số trận thắng đã ghi nhận." />
            <ProfileMetricCard gameId={gameId} label="Lượt thua" value={formatNumber(metrics.lose)} caption="Toàn thời gian" help="Số trận thua đã ghi nhận." />
            <ProfileMetricCard gameId={gameId} label="Tổng lượt nhân vật" value={formatNumber(metrics.characterTotal)} caption="Toàn thời gian · không tính key hệ thống" help="Tổng lượt đếm của các nhân vật được công khai." />
            <ProfileMetricCard gameId={gameId} label="Nổ đôi" value={formatNumber(metrics.noDoi)} caption="Toàn thời gian · sự kiện may mắn" help="Số lần sự kiện nổ đôi đã ghi nhận." />
            <ProfileMetricCard gameId={gameId} label="Nổ ba" value={formatNumber(metrics.noBa)} caption="Toàn thời gian · sự kiện may mắn" help="Số lần sự kiện nổ ba đã ghi nhận." />
          </div>
        </div>
      ) : null}
    </PageLayout>
  );
}
