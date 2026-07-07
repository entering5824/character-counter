import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  createGameCatalog,
  getDefaultEquipmentForCharacter,
  getDefaultScores,
  getObsCharacterRankForGame,
  setCharacterEquipmentMapping,
} from "../lib/constants.js";
import { normalizeScores, normalizeSelected } from "../lib/scoreUtils.js";
import { fetchState } from "../lib/stateApi.js";
import { readObsScope } from "../lib/obsUrl.js";
import { calculateObsFitScale, OBS_LAYOUT_MODES, resolveObsLayoutMode } from "../lib/obsLayout.js";
import BorderGlow from "../components/BorderGlow.jsx";
import ShinyText from "../components/ShinyText.jsx";
import "./Obs.css";
import { handleImageFallback } from "../lib/assets.js";
import { OBS_THEMES as OBS_THEME_OPTIONS } from "../lib/obsPresets.js";
import "./ObsLayout.css";

const OPAQUE_ALPHA_MIN = 128;
const DOMINANT_COLOR_SAMPLE_SIZE = 48;
const DOMINANT_COLOR_SATURATION = 1.45;
const OBS_POLL_INTERVAL_MS = 2500;
const OBS_THEMES = new Set(OBS_THEME_OPTIONS.map((theme) => theme.id));
const OBS_ENGINE_OVERLAP_RATIO = 0.316227766;
const OBS_IMAGE_SCALE = 1.188;
const dominantColorCache = new Map();
function useObsLayoutMode(rootRef, forcedMode) {
  const [autoMode, setAutoMode] = useState(() => resolveObsLayoutMode(window.innerWidth, window.innerHeight));

  useEffect(() => {
    if (forcedMode) return undefined;

    const root = rootRef.current;
    if (!root) return undefined;

    let frame = 0;
    const updateMode = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = root.clientWidth || window.innerWidth;
        const height = window.innerHeight;
        const nextMode = resolveObsLayoutMode(width, height);
        setAutoMode((current) => (current === nextMode ? current : nextMode));
      });
    };

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateMode);
    observer?.observe(root);
    window.addEventListener("resize", updateMode);
    updateMode();

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", updateMode);
    };
  }, [forcedMode, rootRef]);

  return forcedMode ?? autoMode;
}

function useObsViewportFit(rootRef, widgetRef, requestedScale, dependencies) {
  const [fitScale, setFitScale] = useState(1);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const widget = widgetRef.current;
    if (!root || !widget) return undefined;

    let frame = 0;
    const updateFit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // OBS/Chromium can report a root box a pixel or two larger than the
        // actual Browser Source viewport (notably with device scaling).
        const viewportWidth = Math.min(root.clientWidth || window.innerWidth, window.innerWidth);
        const viewportHeight = Math.min(root.clientHeight || window.innerHeight, window.innerHeight);
        const contentWidth = widget.scrollWidth;
        const contentHeight = widget.scrollHeight;
        const nextFit = calculateObsFitScale(
          viewportWidth,
          viewportHeight,
          contentWidth,
          contentHeight,
          requestedScale,
        );
        setFitScale((current) => (Math.abs(current - nextFit) < 0.001 ? current : nextFit));
      });
    };

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateFit);
    observer?.observe(root);
    observer?.observe(widget);
    window.addEventListener("resize", updateFit);
    updateFit();

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", updateFit);
    };
  }, [dependencies, requestedScale, rootRef, widgetRef]);

  return fitScale;
}

function loadDominantOpaqueColor(src) {
  if (dominantColorCache.has(src)) return dominantColorCache.get(src);

  const pending = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const size = DOMINANT_COLOR_SAMPLE_SIZE;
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
          if (a < OPAQUE_ALPHA_MIN) continue;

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

        rOut = Math.min(255, Math.max(0, luma + (rOut - luma) * DOMINANT_COLOR_SATURATION));
        gOut = Math.min(255, Math.max(0, luma + (gOut - luma) * DOMINANT_COLOR_SATURATION));
        bOut = Math.min(255, Math.max(0, luma + (bOut - luma) * DOMINANT_COLOR_SATURATION));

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

function useObsRemoteState(gameId, catalog, scope) {
  const [scores, setScores] = useState(() => normalizeScores(gameId, getDefaultScores(gameId)));
  const [selected, setSelected] = useState(() => normalizeSelected(gameId, catalog.defaultSelected));

  const readFromApi = useCallback(() => {
    fetchState(gameId, "obs", scope)
      .then((state) => {
        const apiScores = state?.main?.scores;
        if (apiScores && typeof apiScores === "object") {
          setScores((prev) => normalizeScores(gameId, { ...prev, ...apiScores }));
        }

        const apiSelected = state?.main?.selected;
        if (Array.isArray(apiSelected)) {
          setSelected(normalizeSelected(gameId, apiSelected));
        }

        setCharacterEquipmentMapping(
          gameId,
          state?.main?.characterEquipment ?? state?.main?.characterWEngines ?? {},
        );
      })
      .catch(() => {
        // Keep current state if API is unavailable.
      });
  }, [gameId, scope]);

  useEffect(() => {
    readFromApi();
    const interval = setInterval(readFromApi, OBS_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [readFromApi]);

  return { scores, selected };
}

function useObsCharacterGroups(selected, catalog) {
  return useMemo(() => {
    const selectedSet = new Set(selected);
    const selectedChars = catalog.availableCharacters.filter((c) => selectedSet.has(c.name));
    const limitedChars = selectedChars.filter((c) => !catalog.defaultSelected.includes(c.name));
    const selectedByName = new Map(selectedChars.map((c) => [c.name, c]));
    const standardChars = catalog.defaultSelected.map((name) => selectedByName.get(name)).filter(Boolean);
    const splitAt = Math.ceil(standardChars.length / 2);

    return {
      limitedChars,
      standardTop: standardChars.slice(0, splitAt),
      standardBottom: standardChars.slice(splitAt),
    };
  }, [catalog, selected]);
}

function useDominantColors(items, getKey, getSrc, enabled = true) {
  const [colors, setColors] = useState({});

  useEffect(() => {
    if (!enabled) return;

    const missing = [];
    for (const item of items) {
      const key = getKey(item);
      const src = getSrc(item);
      if (!key || !src || colors[key]) continue;
      missing.push([key, src]);
    }
    if (missing.length === 0) return;

    let cancelled = false;

    (async () => {
      const entries = await Promise.all(missing.map(async ([key, src]) => [key, await loadDominantOpaqueColor(src)]));
      if (cancelled) return;
      setColors((prev) => {
        const next = { ...prev };
        for (const [key, color] of entries) {
          if (color) next[key] = color;
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [colors, enabled, getKey, getSrc, items]);

  return colors;
}

function CountBadge({ value, pulse = true }) {
  return (
    <span key={value} className={pulse ? "obs-count-badge pop" : "obs-count-badge"}>
      {value}
    </span>
  );
}

const ObsLimitPair = memo(function ObsLimitPair({
  character,
  equipment,
  rank,
  score,
  equipmentScore,
  accent,
  charBorder,
  engineAccent,
  engineBorder,
  rankClass,
}) {
  return (
    <div className="avatar-row avatar-row--limited-pair">
      <div className={`limited-pair ${rankClass}`} style={{ "--pair-engine-border": engineBorder }}>
        <div className="limited-pair__slot limited-pair__character-slot">
          {rank ? <span className="obs-rarity-mark">{rank}</span> : null}
          <div
            className={`avatar-shape avatar-shape--limited ${rankClass}`}
            style={{ "--shape-accent": accent, "--shape-border": charBorder }}
          >
            <img src={character.image} alt={character.name} onError={handleImageFallback} />
          </div>
          <div className="limited-pair__count-slot limited-pair__count-slot--char limited-pair__counter">
            <CountBadge value={score} />
          </div>
        </div>

        <div className="limited-pair__slot limited-pair__engine-slot">
          <div
            className={`wengine-shape wengine-shape--overlay ${rankClass}`}
            style={{ "--shape-accent": engineAccent, "--shape-border": engineBorder }}
          >
            <img src={equipment.image} alt="" className="wengine-inline" onError={handleImageFallback} />
          </div>
          <div className="limited-pair__count-slot limited-pair__count-slot--engine limited-pair__counter">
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
  const charBorder = isLimited ? accent : "rgb(0 0 0)";
  const showEngine = showEngines && Boolean(equipment?.image) && isLimited;
  const engineBorder = isLimited && engineAccent ? engineAccent : charBorder;
  const engineAccentFill = isLimited && engineAccent ? engineAccent : accent;
  const rankClass = rank ? `obs-rank-${rank.toLowerCase()}` : "";

  if (isLimited && showEngine) {
    return (
      <ObsLimitPair
        character={character}
        equipment={equipment}
        rank={rank}
        score={score}
        equipmentScore={equipmentScore}
        accent={accent}
        charBorder={charBorder}
        engineAccent={engineAccentFill}
        engineBorder={engineBorder}
        rankClass={rankClass}
      />
    );
  }

  return (
    <div className="avatar-row">
      <div className={`avatar-stack ${isLimited ? rankClass : ""}`}>
        <div
          className={`avatar-shape ${isLimited ? `avatar-shape--limited ${rankClass}` : "avatar-shape--standard"}`}
          style={{ "--shape-accent": accent, "--shape-border": charBorder }}
        >
          <img src={character.image} alt={character.name} onError={handleImageFallback} />
        </div>
        <CountBadge value={score} />
      </div>
    </div>
  );
});

function getItemName(item) {
  return item.name;
}

function getItemImage(item) {
  return item.image;
}

export default function Obs() {
  const { game } = useParams();
  return <ObsGame key={game} gameId={game} />;
}

function ObsGame({ gameId }) {
  const catalog = createGameCatalog(gameId);
  const obsScope = useMemo(() => readObsScope(window.location.search), []);
  const { scores, selected } = useObsRemoteState(gameId, catalog, obsScope);
  const { limitedChars, standardTop, standardBottom } = useObsCharacterGroups(selected, catalog);
  const rootRef = useRef(null);
  const widgetRef = useRef(null);

  const obsConfig = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const scale = Number(params.get("scale") ?? "1");
    const gap = Number(params.get("gap") ?? "");
    const compact = params.get("compact") === "1" || params.get("compact") === "true";
    const stats = params.get("stats") !== "0" && params.get("stats") !== "false";
    const engines = params.get("engines") !== "0" && params.get("engines") !== "false";
    const animateRank = params.get("animate") === "1" || params.get("animate") === "true";
    const requestedMode = params.get("mode")?.toLowerCase();
    const normalizedMode = requestedMode === "compact-hud" ? "compact" : requestedMode;
    const requestedTheme = params.get("theme")?.toLowerCase() || "cyber";
    const title = String(params.get("title") || "PULL TRACKER").slice(0, 40);
    const credit = String(params.get("credit") || "").slice(0, 40);

    return {
      scale: Number.isFinite(scale) && scale > 0 ? Math.min(2, Math.max(0.5, scale)) : 1,
      gap: Number.isFinite(gap) && gap > 0 ? Math.min(140, Math.max(8, gap)) : null,
      compact,
      stats,
      engines,
      animateRank,
      mode: OBS_LAYOUT_MODES.has(normalizedMode) ? normalizedMode : null,
      theme: OBS_THEMES.has(requestedTheme) ? requestedTheme : "cyber",
      title,
      credit,
    };
  }, []);
  const layoutMode = useObsLayoutMode(rootRef, obsConfig.mode);
  const fitDependencies = `${layoutMode}:${limitedChars.length}:${standardTop.length}:${standardBottom.length}:${obsConfig.stats}:${obsConfig.engines}`;
  const fitScale = useObsViewportFit(rootRef, widgetRef, obsConfig.scale, fitDependencies);

  useEffect(() => {
    document.body.classList.add("obs-overlay");
    document.documentElement.classList.add("obs-overlay-document");
    return () => {
      document.body.classList.remove("obs-overlay");
      document.documentElement.classList.remove("obs-overlay-document");
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty("--obs-scale", String(obsConfig.scale));
    document.documentElement.style.setProperty("--obs-engine-overlap-ratio", String(OBS_ENGINE_OVERLAP_RATIO));
    document.documentElement.style.setProperty("--obs-image-scale", String(OBS_IMAGE_SCALE));
    if (obsConfig.gap != null) document.documentElement.style.setProperty("--obs-gap", `${obsConfig.gap}px`);
    document.documentElement.dataset.obsCompact = obsConfig.compact ? "1" : "0";
    document.documentElement.dataset.obsEngines = obsConfig.engines ? "1" : "0";
    document.documentElement.dataset.obsAnimate = obsConfig.animateRank ? "1" : "0";
  }, [obsConfig]);

  const getEquipmentKey = useCallback((character) => (
    getDefaultEquipmentForCharacter(gameId, character.name)?.id ?? ""
  ), [gameId]);
  const getEquipmentImage = useCallback((character) => (
    getDefaultEquipmentForCharacter(gameId, character.name)?.image ?? ""
  ), [gameId]);
  const accentByName = useDominantColors(limitedChars, getItemName, getItemImage);
  const accentByEngineId = useDominantColors(limitedChars, getEquipmentKey, getEquipmentImage, obsConfig.engines);
  const winRate = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    return total > 0 ? Math.round((wins / total) * 100) : 0;
  }, [scores.lose, scores.win]);

  const renderAvatarRow = useCallback((character) => {
    const equipment = getDefaultEquipmentForCharacter(gameId, character.name);
    const isLimited = !catalog.defaultSelected.includes(character.name);
    const accent = isLimited ? (accentByName[character.name] ?? "rgb(220 220 220)") : "rgb(235 235 235)";
    const equipmentKey = equipment?.id ? `eq:${equipment.id}` : null;

    return (
      <ObsAvatarRow
        key={character.name}
        character={character}
        equipment={equipment}
        isLimited={isLimited}
        rank={isLimited ? getObsCharacterRankForGame(gameId, character.name) : null}
        score={scores[character.name] ?? 0}
        equipmentScore={equipmentKey ? scores[equipmentKey] ?? 0 : 0}
        accent={accent}
        engineAccent={equipment?.id ? accentByEngineId[equipment.id] : null}
        showEngines={obsConfig.engines}
      />
    );
  }, [accentByEngineId, accentByName, catalog.defaultSelected, gameId, obsConfig.engines, scores]);

  if (catalog.availableCharacters.length === 0) {
    return (
      <div ref={rootRef} className="obs-page">
        <div className={`obs-widget match-ui mode-${layoutMode} obs-theme-${obsConfig.theme} has-stats`} data-layout-mode={layoutMode} data-obs-theme={obsConfig.theme}>
          <div className="match-stats">
            <div className="stat">Chưa có dữ liệu cho {catalog.config.label}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="obs-page">
      <div
        ref={widgetRef}
        className={`obs-widget match-ui mode-${layoutMode} obs-theme-${obsConfig.theme}${obsConfig.stats ? " has-stats" : ""}`}
        data-layout-mode={layoutMode}
        data-obs-theme={obsConfig.theme}
        style={{ "--obs-fit-scale": fitScale }}
      >
        {obsConfig.stats ? (
          <BorderGlow
            className="obs-stat-glow"
            glowColor="190 90 75"
            backgroundColor="rgba(8, 12, 18, 0.72)"
            borderRadius={20}
            glowRadius={28}
            glowIntensity={0.75}
            animated
            colors={["#38bdf8", "#a78bfa", "#f472b6"]}
            fillOpacity={0.28}
          >
          <div className="match-stats">
            <div className="match-stats__header">
              <span className="match-stats__title">
                <span className="match-stats__title-full">
                  <ShinyText text={obsConfig.title} speed={2} delay={0} color="#b5b5b5" shineColor="#ffffff" spread={120} direction="left" yoyo={false} pauseOnHover={false} disabled={false} />
                </span>
                <span className="match-stats__title-short">Pull</span>
              </span>
              <span className="match-stats__game">{gameId.toUpperCase()}</span>
            </div>
            <div className="stat win"><span className="stat__label"><span className="stat__label-full">WIN</span><span className="stat__label-short">W</span></span><span className="stat__value">{scores.win ?? 0}</span></div>
            <div className="stat lose"><span className="stat__label"><span className="stat__label-full">LOSE</span><span className="stat__label-short">L</span></span><span className="stat__value">{scores.lose ?? 0}</span></div>
            <div className="stat rate"><span className="stat__label"><span className="stat__label-full">RATE</span><span className="stat__label-short">R</span></span><span className="stat__value">{winRate}%</span></div>
            <div className="stat multi"><span className="stat__label">X2</span><span className="stat__value">{scores.noDoi ?? 0}</span></div>
            <div className="stat multi"><span className="stat__label">X3</span><span className="stat__value">{scores.noBa ?? 0}</span></div>
            {obsConfig.credit ? <div className="stat-credit">{obsConfig.credit}</div> : null}
          </div>
          </BorderGlow>
        ) : null}

        <div className="avatar-group">
          <div className="limited-group obs-targets" aria-label="Nhân vật giới hạn">
            {limitedChars.map(renderAvatarRow)}
          </div>

          <div className="standard-group obs-character-grid" aria-label="Nhân vật thường">
            <div className="avatar-rowset avatar-rowset--top">
              {standardTop.map(renderAvatarRow)}
            </div>
            <div className="avatar-rowset avatar-rowset--bottom">
              {standardBottom.map(renderAvatarRow)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
