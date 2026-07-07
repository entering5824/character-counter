import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import PageLayout from "../components/PageLayout.jsx";
import Card from "../components/Card.jsx";
import SectionTitle from "../components/SectionTitle.jsx";
import EmptyState from "../components/EmptyState.jsx";
import GameSwitcher from "../components/GameSwitcher.jsx";
import { fetchState } from "../lib/stateApi.js";
import { createGameCatalog } from "../lib/constants.js";
import { useGame } from "../lib/gameContext.jsx";
import { getGameAccentStyle, getGameUiMeta } from "../lib/gameUi.js";

const SCORE_SYSTEM_KEYS = new Set(["win", "lose", "noDoi", "noBa", "standardHistory", "limitedHistory"]);

function ProfileMetricCard({ label, value, caption, gameId, featured = false }) {
  return (
    <Card className={["cc-game-stat-card p-5", featured ? "cc-game-stat-card--featured" : ""].join(" ")} style={getGameAccentStyle(gameId)}>
      <SectionTitle>{label}</SectionTitle>
      <div className="cc-stat-number text-4xl font-black text-white">{value}</div>
      {caption ? <div className="mt-2 text-xs font-semibold text-white/45">{caption}</div> : null}
    </Card>
  );
}

export default function PublicProfile() {
  const { owner } = useParams();
  const { gameId } = useGame();
  const catalog = createGameCatalog(gameId);
  const gameMeta = getGameUiMeta(gameId);
  const [profile, setProfile] = useState({ owner: null, gameId: null, state: null, status: "loading" });
  const isCurrentRequest = profile.owner === owner && profile.gameId === gameId;
  const state = isCurrentRequest ? profile.state : null;
  const status = isCurrentRequest ? profile.status : "loading";

  useEffect(() => {
    let active = true;
    fetchState(gameId, "profile", { owner })
      .then((data) => {
        if (!active) return;
        setProfile({ owner, gameId, state: data, status: data ? "ready" : "empty" });
      })
      .catch(() => {
        if (active) setProfile({ owner, gameId, state: null, status: "error" });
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

  return (
    <PageLayout
      title={`Hồ sơ ${owner}`}
      subtitle={`Hồ sơ công khai · ${catalog.config.label}`}
      backTo="/showcase"
      backLabel="← Showcase"
      actions={<GameSwitcher value={gameId} compact />}
    >
      {status === "loading" ? (
        <EmptyState type="loading" title="Đang tải hồ sơ" description={`Đang lấy dữ liệu công khai của ${owner} trong ${catalog.config.label}.`} />
      ) : null}

      {status === "error" ? (
        <EmptyState type="error" title="Không thể tải hồ sơ" description="Hồ sơ có thể chưa công khai hoặc server đang tạm thời không phản hồi." />
      ) : null}

      {status === "empty" ? (
        <EmptyState type="empty" title="Hồ sơ chưa có dữ liệu" description={`Khi người dùng bắt đầu ghi nhận bộ đếm ${catalog.config.label}, các chỉ số công khai sẽ xuất hiện ở đây.`} />
      ) : null}

      {status === "ready" && state ? (
        <div className="space-y-6" style={getGameAccentStyle(gameId)}>
          <div className="cc-public-hero cc-panel-strong relative overflow-hidden rounded-[28px] p-6">
            <div className="cc-subtle-grid pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative flex flex-wrap items-end justify-between gap-5">
              <div>
                <div className="cc-pill mb-4">{catalog.config.label} · {gameMeta.label}</div>
                <h1 className="text-[clamp(28px,3.8vw,48px)] font-black leading-none tracking-[-0.06em] text-white">{owner}</h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
                  Hồ sơ công khai tối giản, tập trung vào chỉ số chính và đổi accent theo game đang xem để người dùng quét nhanh ngữ cảnh.
                </p>
              </div>
              <div className="grid h-16 w-16 place-items-center rounded-3xl border border-white/10 bg-white/[0.045] text-2xl font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,.06)]" aria-hidden="true">
                {gameMeta.mark}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 max-[840px]:grid-cols-2 max-[560px]:grid-cols-1">
            <ProfileMetricCard gameId={gameId} featured label="Tổng trận" value={metrics.total} caption="WIN + LOSE" />
            <ProfileMetricCard gameId={gameId} label="Tỷ lệ thắng" value={`${metrics.rate}%`} caption={`${metrics.win}/${metrics.total || 0} trận thắng`} />
            <ProfileMetricCard gameId={gameId} label="WIN" value={metrics.win} caption="Tổng lượt thắng" />
            <ProfileMetricCard gameId={gameId} label="LOSE" value={metrics.lose} caption="Tổng lượt thua" />
            <ProfileMetricCard gameId={gameId} label="Tổng lượt nhân vật" value={metrics.characterTotal} caption="Không tính key hệ thống" />
            <ProfileMetricCard gameId={gameId} label="Nổ đôi" value={metrics.noDoi} caption="Sự kiện may mắn" />
            <ProfileMetricCard gameId={gameId} label="Nổ ba" value={metrics.noBa} caption="Sự kiện may mắn" />
          </div>
        </div>
      ) : null}
    </PageLayout>
  );
}
