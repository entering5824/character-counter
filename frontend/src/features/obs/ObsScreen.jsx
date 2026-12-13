import { useCallback, useLayoutEffect, useMemo } from "react";
import { useLocation, useParams } from "react-router-dom";
import { getDefaultEquipmentForCharacter } from "@/shared/lib/games/catalog.js";
import { useCharacterCatalog } from "@/features/catalog/useCharacterCatalog.js";
import { readObsScope } from "./obsUrl.js";
import { useObsRemoteState } from "./useObsRemoteState.js";
import { characterKey, useObsCharacterGroups, useFreshness, useConnectionRecovery } from "./obsPresentation.js";
import { getCharacterImagePath, getEquipmentImagePath } from "@/shared/lib/assets.js";
import BroadcastOverlay from "./BroadcastOverlay.jsx";
import "./ObsScreen.css";

const wwWeapons = {
  "moongazer-s-sigil": "moongazers-sigil",
  "daybreaker-s-spine": "daybreakers-spine",
  "firstlight-s-herald": "firstlights-herald",
};

function withWwImages(catalog) {
  const root = catalog.availableCharacters
    .flatMap(c => [c.image, c.equipment?.image])
    .find(url => url?.includes("/assets/games/wuthering-waves/"))
    ?.split("/assets/games/")[0];
  if (!root) return catalog;
  const availableCharacters = catalog.availableCharacters.map(c => {
    const gear = c.equipment;
    const slug = gear?.slug;
    const portrait = c.slug && root + "/" + getCharacterImagePath("ww", c.slug);
    const weapon = slug && root + "/" + getEquipmentImagePath("ww", wwWeapons[slug] ?? slug);
    return {
      ...c, image: c.image || c.characterImageUrl || portrait, alternate: portrait,
      equipment: gear && { ...gear, image: gear.image || gear.equipmentImageUrl || weapon, alternate: weapon },
    };
  });
  return { ...catalog, availableCharacters };
}

const OBS_SYSTEM_LABELS = Object.freeze({
  gi: "LEY LINE",
  hsr: "ASTRAL LINK",
  zzz: "PROXY FEED",
  ww: "RESONANCE LINK",
});

function ObsStateWidget({gameId,state,message}) {
  return <div className="obs-page" data-obs-game={gameId}>
    <div className="obs-widget obs-state" data-ui-state={state}>
      <strong>{OBS_SYSTEM_LABELS[gameId]}</strong>{message}
    </div>
  </div>;
}

export default function ObsScreen({ language = "vi" }) {
  const { game } = useParams();
  const { search } = useLocation();
  const owner = readObsScope(search)?.owner ?? "";
  return <ObsGame language={language} key={JSON.stringify([game, owner])} gameId={game} />;
}

function ObsGame({ gameId, language }) {
  const english = language === "en";
  const { search } = useLocation();
  const { catalog, loading: catalogLoading, error: catalogError } = useCharacterCatalog(gameId);
  const owner = readObsScope(search)?.owner;
  const obsScope = useMemo(() => owner ? { owner } : null, [owner]);

  const { scores, selected, connectionState, lastSyncedAt, lastSyncDurationMs, lastRecoveredAt, equipmentRevision } = useObsRemoteState(gameId, catalog, obsScope);
  const freshness = useFreshness(lastSyncedAt, connectionState);
  const recovering = useConnectionRecovery(connectionState, lastRecoveredAt);
  const displayCatalog = useMemo(() => gameId === "ww" ? withWwImages(catalog) : catalog, [catalog, gameId]);
  const { limitedChars, standardChars } = useObsCharacterGroups(selected, displayCatalog);

  const obsConfig = useMemo(() => {
    const params = new URLSearchParams(search);
    const stats = params.get("stats") !== "0" && params.get("stats") !== "false";
    const engines = params.get("engines") !== "0" && params.get("engines") !== "false";
    const animateEffects = params.get("animate") !== "0" && params.get("animate") !== "false";
    return {
      language,
      stats,
      engines,
      animateEffects,
    };
  }, [search, language]);

  useLayoutEffect(() => {
    const previousLanguage = document.documentElement.lang;
    document.documentElement.lang = language;
    document.body.classList.add("obs-overlay");
    document.documentElement.classList.add("obs-overlay-document");
    return () => {
      document.documentElement.lang = previousLanguage;
      document.body.classList.remove("obs-overlay");
      document.documentElement.classList.remove("obs-overlay-document");
    };
  }, [language]);

  useLayoutEffect(() => {
    document.documentElement.dataset.obsAnimate = obsConfig.animateEffects ? "1" : "0";
    return () => {
      delete document.documentElement.dataset.obsAnimate;
    };
  }, [obsConfig.animateEffects]);

  const resolveEquipment = useCallback((character) => {
    if (character.equipment?.slug) {
      return {
        id: character.equipment.slug,
        slug: character.equipment.slug,
        label: character.equipment.name || character.equipment.slug,
        image: character.equipment.image,
        alternate: character.equipment.alternate,
      };
    }
    return getDefaultEquipmentForCharacter(gameId, characterKey(character));
  // The catalog mapping is external; revision invalidates equipment lookup.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, equipmentRevision]);
  const winRate = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    return total > 0 ? Math.round((wins / total) * 100) : null;
  }, [scores.lose, scores.win]);

  const matchSignal = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    const delta = wins - losses;
    if (total === 0) return { label: "Δ —", tone: "idle" };
    if (delta > 0) return { label: `Δ +${delta}`, tone: "positive" };
    if (delta < 0) return { label: `Δ ${delta}`, tone: "negative" };
    return { label: "Δ 0", tone: "balanced" };
  }, [scores.lose, scores.win]);

  const nextOutcome = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    if (total === 0) return null;
    const nextTotal = total + 1;
    return {
      winRate: Math.round(((wins + 1) / nextTotal) * 100),
      loseRate: Math.round((wins / nextTotal) * 100),
    };
  }, [scores.lose, scores.win]);

  const linkQuality = connectionState === "live" && Number(lastSyncDurationMs) >= 1_500 ? "slow" : "normal";
  const connectionLabel = recovering
    ? "LINK OK"
    : connectionState === "live"
      ? linkQuality === "slow" ? "DELAY" : "LIVE"
      : connectionState === "stale"
        ? `HOLD${freshness.label ? ` ${freshness.label}` : ""}`
        : connectionState === "offline"
          ? "OFF"
          : connectionState === "retrying"
            ? "RETRY"
            : "SYNC";

  if (catalogLoading) return <ObsStateWidget gameId={gameId} state="loading" message={english ? `Preparing overlay…` : "Đang chuẩn bị overlay…"} />;
  if (catalogError) return <ObsStateWidget gameId={gameId} state="error" message={english ? `Catalog temporarily unavailable` : "Catalog tạm thời không khả dụng"} />;
  if (catalog.availableCharacters.length === 0) return <ObsStateWidget gameId={gameId} state="empty" message={english ? `No data for ${catalog.config.label}` : `Chưa có dữ liệu cho ${catalog.config.label}`} />;
  if (connectionState === "connecting") return <ObsStateWidget gameId={gameId} state="connecting" message={english ? `Syncing data…` : "Đang đồng bộ dữ liệu…"} />;
  if (connectionState === "retrying") return <ObsStateWidget gameId={gameId} state="retrying" message={english ? `Reconnecting…` : "Đang kết nối lại…"} />;
  if (connectionState === "offline" && !lastSyncedAt) return <ObsStateWidget gameId={gameId} state="offline" message={english ? `Data source offline` : "Nguồn dữ liệu đang ngoại tuyến"} />;
  return <BroadcastOverlay game={gameId} limited={limitedChars} standard={standardChars}
    scores={scores} resolveEquipment={resolveEquipment} options={obsConfig} rate={winRate}
    connection={connectionState} status={connectionLabel}
    description={`${gameId} · ${connectionLabel} · ${matchSignal.label} · ${nextOutcome ? nextOutcome.winRate+"% / "+nextOutcome.loseRate+"%" : "—"}`}/>;
}
