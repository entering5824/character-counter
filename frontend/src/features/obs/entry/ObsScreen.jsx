import {equipmentFor,withWwImages} from "../core/studioCatalog.js";
import StudioOverlay from "../layouts/StudioOverlay.jsx";
import {normalize,validStudioQuery,winPercent} from "../core/studio.js";
import {label} from "../core/studioText.js";
import { readSample } from "../core/sample.js";
import SampleOverlay from "../layouts/SampleOverlay.jsx";
import { useCallback, useLayoutEffect, useMemo } from "react";
import { useLocation, useParams } from "react-router-dom";
import { useCharacterCatalog } from "@/features/catalog/useCharacterCatalog.js";
import { readObsScope, readObsLayout } from "../core/obsUrl.js";
import { useObsRemoteState } from "../core/useObsRemoteState.js";
import { useObsCharacterGroups, useFreshness, useConnectionRecovery } from "../core/obsPresentation.js";
import CompactOverlay from "../layouts/CompactOverlay.jsx";
import "../styles/ObsScreen.css";

const EMPTY_ROSTER = Object.freeze([]);

const OBS_SYSTEM_LABELS = Object.freeze({
  gi: "LEY LINE",
  hsr: "ASTRAL LINK",
  zzz: "PROXY FEED",
  ww: "RESONANCE LINK",
});

function ObsStateWidget({gameId,state,message}) {
  return <div className="obs-page" data-obs-game={gameId}>
    <div className="obs-widget obs-state" data-ui-state={state}>
      <strong>{OBS_SYSTEM_LABELS[gameId] ?? gameId.toUpperCase()}</strong>{message}
    </div>
  </div>;
}

export default function ObsScreen() {
  const { game } = useParams();
  const { search } = useLocation();
  const query = new URLSearchParams(search);
  const studio = query.get("v") === "2";
  const counts = !studio && readSample(search);
  if (counts) return <StaticSample game={game} counts={counts}/>;
  const owner = readObsScope(search)?.owner ?? "";
  if(studio && (!validStudioQuery(query)||search.length>2048 || !owner || owner.length>80 || query.getAll("owner").length!==1 || Array.from(owner).some(ch=>ch.charCodeAt(0)<32||ch.charCodeAt(0)===127))){
    return <ObsStateWidget gameId={game} state="error" message={label(query.get("lang")||"en","error")}/>;
  }
  return <ObsGame key={JSON.stringify([game, owner])} gameId={game} />;
}

function StaticSample({ game, counts }) {
  useOverlayDocument(game, false, false);
  return <SampleOverlay game={game} counts={counts}/>;
}

function useOverlayDocument(gameId, brightPreview, animateEffects) {
  useLayoutEffect(() => {
    const previousLanguage = document.documentElement.lang;
    document.documentElement.lang = "en";
    document.body.classList.add("obs-overlay");
    document.documentElement.classList.add("obs-overlay-document");
    const isObs = "obsstudio" in window || /\bOBS(?:-Studio)?\//i.test(navigator.userAgent);
    if (!isObs && window.self === window.top) {
      document.documentElement.classList.add("obs-browser-preview");
      if (brightPreview && ["gi","hsr","zzz","ww"].includes(gameId)) {
        document.documentElement.style.setProperty("--obs-preview-art", `url("/backgrounds/${gameId}.webp")`);
      }
    }
    return () => {
      document.documentElement.style.removeProperty("--obs-preview-art");
      document.documentElement.lang = previousLanguage;
      document.body.classList.remove("obs-overlay");
      document.documentElement.classList.remove("obs-overlay-document", "obs-browser-preview");
    };
  }, [gameId, brightPreview]);

  useLayoutEffect(() => {
    document.documentElement.dataset.obsAnimate = animateEffects ? "1" : "0";
    return () => {
      delete document.documentElement.dataset.obsAnimate;
    };
  }, [animateEffects]);
}

function ObsGame({ gameId }) {
  const { search } = useLocation();
  const { catalog, loading: catalogLoading, error: catalogError, refetch } = useCharacterCatalog(gameId,{retry:true});
  const owner = readObsScope(search)?.owner;
  const obsScope = useMemo(() => owner ? { owner } : null, [owner]);

  const { scores, selected, connectionState, lastSyncedAt, lastSyncDurationMs, lastRecoveredAt, equipmentRevision } = useObsRemoteState(gameId, catalog, obsScope, refetch);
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
      stats,
      ...readObsLayout(search),
      engines,
      animateEffects,
      brightPreview: params.get("preview") === "bright",
      light: params.get("animate") === "light",
    };
  }, [search]);

  useOverlayDocument(gameId, obsConfig.brightPreview, obsConfig.animateEffects);

  const resolveEquipment = useCallback((character) => {
    return equipmentFor(gameId,character);
  // The catalog mapping is external; revision invalidates equipment lookup.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, equipmentRevision]);
  const winRate = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    return total > 0 ? winPercent(wins,losses) : null;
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

  const query=new URLSearchParams(search);
  if(query.get("v")==="2")return <StudioSource {...{query,catalogLoading,lastSyncedAt,catalogError,connectionState,gameId,limitedChars,standardChars,scores,resolveEquipment,recovering}} catalogEmpty={!catalog.availableCharacters.length}/>;
  if (catalogLoading) return <ObsStateWidget gameId={gameId} state="loading" message={`Preparing overlay…`} />;
  if (catalogError) return <ObsStateWidget gameId={gameId} state="error" message={`Catalog temporarily unavailable`} />;
  if (catalog.availableCharacters.length === 0) return <ObsStateWidget gameId={gameId} state="empty" message={`No data for ${catalog.config.label}`} />;
  if (connectionState === "connecting") return <ObsStateWidget gameId={gameId} state="connecting" message={`Syncing data…`} />;
  if (connectionState === "retrying") return <ObsStateWidget gameId={gameId} state="retrying" message={`Reconnecting…`} />;
  if (connectionState === "offline" && !lastSyncedAt) return <ObsStateWidget gameId={gameId} state="offline" message={`Data source offline`} />;
  const rateEffect = winRate > 70;
  return <CompactOverlay game={catalog.config.preset ?? gameId} limited={limitedChars} standard={obsConfig.limitedOnly ? EMPTY_ROSTER : standardChars}
    scores={scores} resolveEquipment={resolveEquipment} options={obsConfig} rate={winRate} rateEffect={rateEffect}
    connection={connectionState} status={connectionLabel}
    description={`${gameId} · ${connectionLabel} · ${matchSignal.label} · ${nextOutcome ? nextOutcome.winRate+"% / "+nextOutcome.loseRate+"%" : "—"}`}/>;
}

function StudioSource({catalogEmpty,query,catalogLoading,lastSyncedAt,catalogError,connectionState,gameId,limitedChars,standardChars,scores,resolveEquipment,recovering}){
  const config=normalize(Object.fromEntries(query));
  if(catalogEmpty&&!catalogLoading&&!catalogError)return null;
  const pending=catalogLoading||!lastSyncedAt;
  const failed=catalogError||connectionState==="offline";
  if((pending||catalogError)&&config.clean)return null;
  if(pending||catalogError)return <ObsStateWidget gameId={gameId} state={failed?"error":"loading"} message={label(config.lang,failed?"error":"loading")}/>;
  return <StudioOverlay game={gameId} limited={limitedChars} standard={standardChars} {...{scores,resolveEquipment,config}} connection={recovering?"recovering":connectionState}/>;
}
