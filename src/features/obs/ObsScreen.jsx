import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import {
  getDefaultEquipmentForCharacter,
  getDefaultScores,
  getObsCharacterRankForGame,
  setCharacterEquipmentMapping,
} from "@/shared/lib/games/catalog.js";
import { useCharacterCatalog } from "@/features/catalog/useCharacterCatalog.js";
import { normalizeScores, normalizeSelected } from "@/shared/lib/scoreUtils.js";
import { fetchState } from "@/shared/api/stateApi.js";
import { readObsScope } from "./obsUrl.js";
import { CharacterImage, EquipmentImage } from "@/shared/components/AssetImage.jsx";
import { OBS_CONFIG } from "@/shared/config/obs.js";
import { getGameAccentStyle } from "@/shared/lib/games/ui.js";
import "./ObsScreen.css";

const dominantColorCache = new Map();

const OBS_SYSTEM_LABELS = Object.freeze({
  gi: "LEY LINE",
  hsr: "ASTRAL LINK",
  zzz: "PROXY FEED",
  ww: "RESONANCE LINK",
});

function loadDominantOpaqueColor(src) {
  if (dominantColorCache.has(src)) return dominantColorCache.get(src);

  const pending = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const size = OBS_CONFIG.dominantColorSampleSize;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] ?? 0;
          if (a < OBS_CONFIG.opaqueAlphaMin) continue;

          const pr = data[i];
          const pg = data[i + 1];
          const pb = data[i + 2];
          const max = Math.max(pr, pg, pb);
          const min = Math.min(pr, pg, pb);
          const chroma = max - min;
          if (max < 30 || min > 225) continue;

          const weight = chroma > 15 ? chroma * chroma : 1;
          r += pr * weight;
          g += pg * weight;
          b += pb * weight;
          count += weight;
        }

        if (!count) return resolve(null);

        let rOut = r / count;
        let gOut = g / count;
        let bOut = b / count;
        const luma = 0.299 * rOut + 0.587 * gOut + 0.114 * bOut;

        rOut = Math.min(255, Math.max(0, luma + (rOut - luma) * OBS_CONFIG.dominantColorSaturation));
        gOut = Math.min(255, Math.max(0, luma + (gOut - luma) * OBS_CONFIG.dominantColorSaturation));
        bOut = Math.min(255, Math.max(0, luma + (bOut - luma) * OBS_CONFIG.dominantColorSaturation));

        resolve(`rgb(${Math.round(rOut)} ${Math.round(gOut)} ${Math.round(bOut)})`);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  dominantColorCache.set(src, pending);
  return pending;
}

function characterKey(character) {
  return character?.slug || character?.name || "";
}

function getObsRetryDelayMs(failureCount, hydrated) {
  if (hydrated) return Math.min(OBS_CONFIG.pollIntervalMs * 2, OBS_CONFIG.pollIntervalMs + failureCount * 1_250);
  return Math.min(OBS_CONFIG.pollIntervalMs * 2, 700 * (2 ** Math.min(failureCount, 3)));
}

function useObsRemoteState(gameId, catalog, scope) {
  const [scores, setScores] = useState(() => normalizeScores(gameId, getDefaultScores(gameId)));
  const [selected, setSelected] = useState(() => normalizeSelected(gameId, catalog.defaultSelected));
  const [connectionState, setConnectionState] = useState("connecting");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [lastSyncDurationMs, setLastSyncDurationMs] = useState(null);
  const [lastRecoveredAt, setLastRecoveredAt] = useState(null);
  const hydratedRef = useRef(false);
  const failureCountRef = useRef(0);

  useEffect(() => {
    let active = true;
    let timer;
    let controller;
    hydratedRef.current = false;
    failureCountRef.current = 0;
    setLastSyncedAt(null);
    setLastSyncDurationMs(null);
    setLastRecoveredAt(null);
    setConnectionState("connecting");

    const scheduleNextPoll = (delay) => {
      if (!active) return;
      timer = window.setTimeout(poll, delay);
    };

    const poll = async () => {
      if (!active || catalog.availableCharacters.length === 0) return;
      controller = new AbortController();
      const requestStartedAt = performance.now();
      try {
        const state = await fetchState(gameId, "obs", scope, { signal: controller.signal });
        if (!active) return;
        const apiScores = state?.main?.scores;
        if (!apiScores || typeof apiScores !== "object" || Array.isArray(apiScores) || !Array.isArray(state?.main?.selected)) {
          throw new Error("Incomplete OBS state");
        }
        setScores(normalizeScores(gameId, apiScores));
        setSelected(normalizeSelected(gameId, state.main.selected));
        setCharacterEquipmentMapping(gameId, state?.main?.characterEquipment ?? state?.main?.characterWEngines ?? {});
        hydratedRef.current = true;
        const syncedAt = Date.now();
        if (failureCountRef.current > 0) setLastRecoveredAt(syncedAt);
        failureCountRef.current = 0;
        setLastSyncedAt(syncedAt);
        setLastSyncDurationMs(Math.max(0, Math.round(performance.now() - requestStartedAt)));
        setConnectionState("live");
        scheduleNextPoll(OBS_CONFIG.pollIntervalMs);
      } catch (error) {
        if (!active || error?.name === "AbortError") return;
        failureCountRef.current += 1;

        // A transient failure should feel like a reconnect, not an instant hard
        // failure. Once hydrated, keep the last valid values visible and only
        // degrade the chrome/freshness indicator.
        if (hydratedRef.current) setConnectionState("stale");
        else if (failureCountRef.current < 3) setConnectionState("retrying");
        else setConnectionState("offline");

        scheduleNextPoll(getObsRetryDelayMs(failureCountRef.current, hydratedRef.current));
      } finally {
        controller = null;
      }
    };

    void poll();
    return () => {
      active = false;
      controller?.abort();
      window.clearTimeout(timer);
    };
  }, [catalog.availableCharacters.length, gameId, scope]);

  return { scores, selected, connectionState, lastSyncedAt, lastSyncDurationMs, lastRecoveredAt };
}

function useObsCharacterGroups(selected, catalog) {
  return useMemo(() => {
    const byKey = new Map(catalog.availableCharacters.map((character) => [characterKey(character), character]));
    const selectedChars = selected.map((key) => byKey.get(key)).filter(Boolean);
    const limitedChars = selectedChars.filter((character) => character.poolType !== "standard");
    const standardChars = selectedChars.filter((character) => character.poolType === "standard");

    // Keep the limited rank order, but return pool groups separately so OBS can
    // preserve a visible hierarchy instead of wrapping both pools together.
    const rankedLimitedChars = ["S", "A"].flatMap((rank) =>
      limitedChars.filter((character) => getObsCharacterRankForGame(catalog.gameId, character.name) === rank),
    );
    const rankedKeys = new Set(rankedLimitedChars.map(characterKey));
    const unrankedLimitedChars = limitedChars.filter((character) => !rankedKeys.has(characterKey(character)));

    return {
      selectedChars,
      limitedChars,
      rankedLimitedChars: [...rankedLimitedChars, ...unrankedLimitedChars],
      standardChars,
    };
  }, [catalog, selected]);
}

function useDominantColors(items, getKey, getSrc, enabled = true) {
  const [sampledColors, setSampledColors] = useState(() => new Map());

  useEffect(() => {
    if (!enabled) return;

    const missing = [];
    const seen = new Set();
    for (const item of items) {
      const src = getSrc(item);
      if (!src || sampledColors.has(src) || seen.has(src)) continue;
      seen.add(src);
      missing.push(src);
    }
    if (missing.length === 0) return;

    let cancelled = false;

    let idleHandle = null;
    let timeoutHandle = null;

    const sample = async () => {
      // Keep color extraction off the critical path without starting every image
      // decode at once. Small batches reduce decode spikes in long-lived OBS
      // browser sources while still filling accent colors quickly.
      const entries = [];
      const batchSize = 3;
      for (let index = 0; index < missing.length && !cancelled; index += batchSize) {
        const batch = missing.slice(index, index + batchSize);
        const resolved = await Promise.all(batch.map(async (src) => [src, await loadDominantOpaqueColor(src)]));
        entries.push(...resolved);
        if (!cancelled && index + batchSize < missing.length) {
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
      }
      if (cancelled) return;
      setSampledColors((prev) => {
        const next = new Map(prev);
        for (const [src, color] of entries) next.set(src, color);
        return next;
      });
    };

    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(() => void sample(), { timeout: 240 });
    } else {
      timeoutHandle = window.setTimeout(() => void sample(), 0);
    }

    return () => {
      cancelled = true;
      if (idleHandle != null && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleHandle);
      if (timeoutHandle != null) window.clearTimeout(timeoutHandle);
    };
  }, [enabled, getSrc, items, sampledColors]);

  return useMemo(() => {
    if (!enabled) return {};
    const colors = {};
    for (const item of items) {
      const key = getKey(item);
      const color = sampledColors.get(getSrc(item));
      if (key && color) colors[key] = color;
    }
    return colors;
  }, [enabled, getKey, getSrc, items, sampledColors]);
}

function formatFreshnessAge(ageMs) {
  if (!Number.isFinite(ageMs) || ageMs < 0) return "";
  if (ageMs < 10_000) return `${Math.max(1, Math.floor(ageMs / 1_000))}s`;
  if (ageMs < 60_000) return `${Math.floor(ageMs / 1_000)}s`;
  if (ageMs < 3_600_000) return `${Math.floor(ageMs / 60_000)}m`;
  return `${Math.floor(ageMs / 3_600_000)}h`;
}

function getFreshnessTickDelay(ageMs) {
  if (!Number.isFinite(ageMs) || ageMs < 15_000) return 1_000;
  if (ageMs < 60_000) return 5_000;
  if (ageMs < 5 * 60_000) return 15_000;
  return 30_000;
}

function useFreshness(lastSyncedAt, connectionState) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!lastSyncedAt || connectionState === "live") return undefined;
    let active = true;
    let timer;

    const tick = () => {
      if (!active) return;
      const current = Date.now();
      setNow(current);
      const ageMs = Math.max(0, current - lastSyncedAt);
      timer = window.setTimeout(tick, getFreshnessTickDelay(ageMs));
    };

    tick();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [connectionState, lastSyncedAt]);

  const ageMs = lastSyncedAt ? Math.max(0, now - lastSyncedAt) : null;
  const tone = ageMs == null || connectionState === "live"
    ? "fresh"
    : ageMs >= 60_000
      ? "critical"
      : ageMs >= 15_000
        ? "warning"
        : "aging";
  const label = connectionState === "live" || ageMs == null ? "" : formatFreshnessAge(ageMs);

  return { ageMs, label, tone };
}

function useConnectionRecovery(connectionState, lastRecoveredAt) {
  const [expiredRecoveryAt, setExpiredRecoveryAt] = useState(null);
  useEffect(() => {
    if (connectionState !== "live" || !lastRecoveredAt) return undefined;
    const timer = window.setTimeout(() => setExpiredRecoveryAt(lastRecoveredAt), 1_800);
    return () => window.clearTimeout(timer);
  }, [connectionState, lastRecoveredAt]);

  return connectionState === "live" && lastRecoveredAt != null && expiredRecoveryAt !== lastRecoveredAt;
}

function CountBadge({ value, pulse = true }) {
  return (
    <span key={value} className={pulse ? "obs-count-badge pop" : "obs-count-badge"}>
      ×{value}
    </span>
  );
}

function StatValue({ value, suffix = "" }) {
  return <span key={`${value}${suffix}`} className="stat__value stat__value--motion">{value}{suffix}</span>;
}

function ObsStateWidget({ gameId, state, message }) {
  const loading = state === "loading" || state === "connecting" || state === "retrying";
  return (
    <div className="obs-page">
      <div className="obs-widget match-ui has-stats obs-widget--state" data-layout-mode="auto" data-game={gameId} data-ui-state={state} style={getGameAccentStyle(gameId)}>
        <div className="match-stats obs-state-panel">
          <span className="obs-state-panel__eyebrow">{OBS_SYSTEM_LABELS[gameId] ?? "OVERLAY"}</span>
          <span className="obs-state-panel__message">{message}</span>
          {loading ? <span className="obs-state-panel__progress" aria-hidden="true" /> : null}
        </div>
        <div className="avatar-group" aria-hidden="true">
          <div className="obs-state-roster">
            {[0, 1, 2, 3].map((item) => <span key={item} className="obs-state-avatar" />)}
          </div>
        </div>
      </div>
    </div>
  );
}

const ObsLimitPair = memo(function ObsLimitPair({
  character,
  equipment,
  score,
  equipmentScore,
  charBorder,
  engineBorder,
  rankClass,
}) {
  return (
    <div className="avatar-row avatar-row--limited-pair">
      <div className={`limited-pair ${rankClass}`}>
        <div className={`limited-pair__slot limited-pair__character-slot ${Number(score) > 0 ? "" : "is-zero"}`}>
          <div
            className={`avatar-shape avatar-shape--limited portrait-frame portrait-frame--character ${rankClass}`}
            style={{ "--frame-color": charBorder }}
          >
            <div className="portrait-frame__rail">
              <div className="portrait-frame__inner">
                <CharacterImage src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="eager" />
              </div>
            </div>
          </div>
          <div className="limited-pair__count-slot limited-pair__count-slot--char">
            <CountBadge value={score} />
          </div>
        </div>

        <div className={`limited-pair__slot limited-pair__engine-slot ${Number(equipmentScore) > 0 ? "" : "is-zero"}`}>
          <div
            className={`wengine-shape wengine-shape--overlay equipment-separator ${rankClass}`}
            style={{ "--frame-color": engineBorder }}
          >
            <div className="portrait-frame portrait-frame--equipment">
              <div className="portrait-frame__rail">
                <div className="portrait-frame__inner">
                  <EquipmentImage src={equipment.image} game={character.game} slug={equipment.slug} alt={equipment.label} className="wengine-inline" loading="eager" />
                </div>
              </div>
            </div>
          </div>
          <div className="limited-pair__count-slot limited-pair__count-slot--engine">
            <CountBadge value={equipmentScore} />
          </div>
        </div>
      </div>
    </div>
  );
});

const ObsAvatarRow = memo(function ObsAvatarRow({
  character,
  equipment,
  isLimited,
  rank,
  score,
  equipmentScore,
  accent,
  engineAccent,
  showEngines,
}) {
  const charBorder = accent;
  const showEngine = showEngines && Boolean(equipment?.id) && isLimited;
  const engineBorder = isLimited && engineAccent ? engineAccent : charBorder;
  const rankClass = rank ? `obs-rank-${rank.toLowerCase()}` : "";

  if (isLimited && showEngine) {
    return (
      <ObsLimitPair
        character={character}
        equipment={equipment}
        score={score}
        equipmentScore={equipmentScore}
        charBorder={charBorder}
        engineBorder={engineBorder}
        rankClass={rankClass}
      />
    );
  }

  return (
    <div className="avatar-row">
      <div className={`avatar-stack ${isLimited ? rankClass : ""} ${Number(score) > 0 ? "" : "is-zero"}`}>
        <div
          className={`avatar-shape portrait-frame portrait-frame--character ${isLimited ? `avatar-shape--limited ${rankClass}` : "avatar-shape--standard"}`}
          style={{ "--frame-color": charBorder }}
        >
          <div className="portrait-frame__rail">
            <div className="portrait-frame__inner">
              <CharacterImage src={character.image} game={character.game} slug={character.slug} alt={character.name} loading="eager" />
            </div>
          </div>
        </div>
        <CountBadge value={score} />
      </div>
    </div>
  );
});

function getItemKey(item) {
  return characterKey(item);
}

function getItemImage(item) {
  return item.image;
}

export default function ObsScreen() {
  const { game } = useParams();
  return <ObsGame key={game} gameId={game} />;
}

function ObsGame({ gameId }) {
  const { search } = useLocation();
  const { catalog, loading: catalogLoading, error: catalogError } = useCharacterCatalog(gameId);
  const obsScope = useMemo(() => readObsScope(search), [search]);
  const { scores, selected, connectionState, lastSyncedAt, lastSyncDurationMs, lastRecoveredAt } = useObsRemoteState(gameId, catalog, obsScope);
  const freshness = useFreshness(lastSyncedAt, connectionState);
  const recovering = useConnectionRecovery(connectionState, lastRecoveredAt);
  const { selectedChars, limitedChars, rankedLimitedChars, standardChars } = useObsCharacterGroups(selected, catalog);

  const obsConfig = useMemo(() => {
    const params = new URLSearchParams(search);
    const stats = params.get("stats") !== "0" && params.get("stats") !== "false";
    const engines = params.get("engines") !== "0" && params.get("engines") !== "false";
    const animateEffects = params.get("animate") !== "0" && params.get("animate") !== "false";
    return {
      stats,
      engines,
      animateEffects,
    };
  }, [search]);

  useEffect(() => {
    document.body.classList.add("obs-overlay");
    document.documentElement.classList.add("obs-overlay-document");
    return () => {
      document.body.classList.remove("obs-overlay");
      document.documentElement.classList.remove("obs-overlay-document");
    };
  }, []);

  useEffect(() => {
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
        label: character.equipment.name,
        image: character.equipment.image,
      };
    }
    return getDefaultEquipmentForCharacter(gameId, characterKey(character));
  }, [gameId]);
  const getEquipmentKey = useCallback((character) => resolveEquipment(character)?.id ?? "", [resolveEquipment]);
  const getEquipmentImage = useCallback((character) => resolveEquipment(character)?.image ?? "", [resolveEquipment]);
  const accentByKey = useDominantColors(selectedChars, getItemKey, getItemImage);
  const accentByEngineId = useDominantColors(limitedChars, getEquipmentKey, getEquipmentImage, obsConfig.engines);
  const winRate = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    return total > 0 ? Math.round((wins / total) * 100) : 0;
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
  const statColumns = 3 + (Number(scores.noDoi) > 0 ? 1 : 0) + (Number(scores.noBa) > 0 ? 1 : 0);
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

  const rosterDensity = useMemo(() => {
    // Limited characters with equipment consume more horizontal area than a
    // standard portrait. Use a weighted load so large rosters compact before
    // they are forced into an unnecessary extra row.
    const standardCount = selectedChars.length - limitedChars.length;
    const limitedWeight = obsConfig.engines ? 1.45 : 1.15;
    const visualLoad = limitedChars.length * limitedWeight + standardCount;

    if (visualLoad >= 10.5) return "compact";
    if (visualLoad >= 7) return "dense";
    return "comfortable";
  }, [limitedChars.length, obsConfig.engines, selectedChars.length]);

  const renderAvatarRow = useCallback((character) => {
    const key = characterKey(character);
    const equipment = resolveEquipment(character);
    const isLimited = character.poolType !== "standard";
    const accent = accentByKey[key] ?? (isLimited ? "rgb(220 220 220)" : "rgb(191 219 254)");
    const equipmentKey = equipment?.id ? `eq:${equipment.id}` : null;
    return (
      <ObsAvatarRow
        key={key}
        character={character}
        equipment={equipment}
        isLimited={isLimited}
        rank={isLimited ? getObsCharacterRankForGame(gameId, character.name) : null}
        score={scores[key] ?? 0}
        equipmentScore={equipmentKey ? scores[equipmentKey] ?? 0 : 0}
        accent={accent}
        engineAccent={equipment?.id ? accentByEngineId[equipment.id] : null}
        showEngines={obsConfig.engines}
      />
    );
  }, [accentByEngineId, accentByKey, gameId, obsConfig.engines, resolveEquipment, scores]);

  if (catalogLoading) return <ObsStateWidget gameId={gameId} state="loading" message="Đang chuẩn bị overlay…" />;
  if (catalogError) return <ObsStateWidget gameId={gameId} state="error" message="Catalog tạm thời không khả dụng" />;
  if (catalog.availableCharacters.length === 0) return <ObsStateWidget gameId={gameId} state="empty" message={`Chưa có dữ liệu cho ${catalog.config.label}`} />;
  if (connectionState === "connecting") return <ObsStateWidget gameId={gameId} state="connecting" message="Đang đồng bộ dữ liệu…" />;
  if (connectionState === "retrying") return <ObsStateWidget gameId={gameId} state="retrying" message="Đang kết nối lại…" />;
  if (connectionState === "offline" && !lastSyncedAt) return <ObsStateWidget gameId={gameId} state="offline" message="Nguồn dữ liệu đang ngoại tuyến" />;

  return (
    <div className="obs-page">
      <div
        className={`obs-widget match-ui${obsConfig.stats ? " has-stats" : ""}`}
        data-layout-mode="auto"
        data-game={gameId}
        data-density={rosterDensity}
        data-roster-count={selectedChars.length}
        data-connection-state={connectionState}
        data-freshness={freshness.tone}
        data-link-quality={linkQuality}
        data-recovering={recovering ? "true" : "false"}
        data-signal-tone={matchSignal.tone}
        style={getGameAccentStyle(gameId)}
      >
        {obsConfig.stats ? (
          <div className="match-stats" style={{ "--obs-stat-columns": statColumns }}>
            <div className="obs-stats-meta" aria-label={`Trạng thái ${connectionLabel}; chênh lệch ${matchSignal.label}${nextOutcome ? `; trận kế tiếp nếu thắng ${nextOutcome.winRate}%, nếu thua ${nextOutcome.loseRate}%` : ""}`}>
              <span className={`obs-decision-signal is-${matchSignal.tone}`}>{matchSignal.label}</span>
              {nextOutcome ? <span className="obs-next-outcome" title="Tỷ lệ sau kết quả kế tiếp">W→{nextOutcome.winRate}% · L→{nextOutcome.loseRate}%</span> : null}
              <span className={`obs-link-state is-${connectionState} is-${freshness.tone} is-${linkQuality}${recovering ? " is-recovering" : ""}`} title={lastSyncedAt ? `Đồng bộ gần nhất ${new Date(lastSyncedAt).toLocaleTimeString()}${freshness.label ? ` · ${freshness.label} trước` : ""}${lastSyncDurationMs != null ? ` · phản hồi ${lastSyncDurationMs}ms` : ""}` : "Chưa đồng bộ"}>
                <span className="obs-link-state__dot" aria-hidden="true" />{connectionLabel}
              </span>
            </div>
            <div className="stat win"><span className="stat__label"><span className="stat__label-full">WIN</span><span className="stat__label-short">W</span></span><StatValue value={scores.win ?? 0} /></div>
            <div className="stat lose"><span className="stat__label"><span className="stat__label-full">LOSE</span><span className="stat__label-short">L</span></span><StatValue value={scores.lose ?? 0} /></div>
            <div className="stat rate"><span className="stat__label"><span className="stat__label-full">RATE</span><span className="stat__label-short">R</span></span><StatValue value={winRate} suffix="%" /></div>
            {Number(scores.noDoi) > 0 ? <div className="stat multi"><span className="stat__label">X2</span><StatValue value={scores.noDoi} /></div> : null}
            {Number(scores.noBa) > 0 ? <div className="stat multi"><span className="stat__label">X3</span><StatValue value={scores.noBa} /></div> : null}
          </div>
        ) : null}

        <div className="avatar-group" aria-label="Đội hình nhân vật">
          <div className="roster-categories">
            {rankedLimitedChars.length > 0 ? (
              <section className="roster-category roster-category--limited" aria-label="Nhân vật giới hạn">
                <div className="roster-row__items">
                  {rankedLimitedChars.map(renderAvatarRow)}
                </div>
              </section>
            ) : null}
            {standardChars.length > 0 ? (
              <section className="roster-category roster-category--standard" aria-label="Nhân vật thường">
                <div className="roster-row__items">
                  {standardChars.map(renderAvatarRow)}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
