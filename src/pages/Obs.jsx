import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AVAILABLE_CHARACTERS,
  DEFAULT_SELECTED,
  getDefaultScores,
  getDefaultWEngineForCharacter,
  getObsCharacterRank,
  setCharacterWEnginesMapping,
} from "../lib/constants.js";
import { normalizeScores, normalizeSelected } from "../lib/scoreUtils.js";
import { fetchState } from "../lib/stateApi.js";
import "./Obs.css";

const OPAQUE_ALPHA_MIN = 128;
const DOMINANT_COLOR_SAMPLE_SIZE = 48;
const DOMINANT_COLOR_SATURATION = 1.45;
const OBS_POLL_INTERVAL_MS = 2500;
const OBS_ENGINE_OVERLAP_RATIO = 0.316227766;
const OBS_IMAGE_SCALE = 1.188;
const dominantColorCache = new Map();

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

function useObsRemoteState() {
  const [scores, setScores] = useState(() => normalizeScores(getDefaultScores()));
  const [selected, setSelected] = useState(() => normalizeSelected(DEFAULT_SELECTED));

  const readFromApi = useCallback(() => {
    fetchState()
      .then((state) => {
        const apiScores = state?.main?.scores;
        if (apiScores && typeof apiScores === "object") {
          setScores((prev) => normalizeScores({ ...prev, ...apiScores }));
        }

        const apiSelected = state?.main?.selected;
        if (Array.isArray(apiSelected)) {
          setSelected(normalizeSelected(apiSelected));
        }

        setCharacterWEnginesMapping(state?.main?.characterWEngines ?? {});
      })
      .catch(() => {
        // Keep current state if API is unavailable.
      });
  }, []);

  useEffect(() => {
    readFromApi();
    const interval = setInterval(readFromApi, OBS_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [readFromApi]);

  return { scores, selected };
}

function useObsCharacterGroups(selected) {
  return useMemo(() => {
    const selectedSet = new Set(selected);
    const selectedChars = AVAILABLE_CHARACTERS.filter((c) => selectedSet.has(c.name));
    const limitedChars = selectedChars.filter((c) => !DEFAULT_SELECTED.includes(c.name));
    const selectedByName = new Map(selectedChars.map((c) => [c.name, c]));
    const standardChars = DEFAULT_SELECTED.map((name) => selectedByName.get(name)).filter(Boolean);

    return {
      limitedChars,
      standardTop: standardChars.slice(0, 3),
      standardBottom: standardChars.slice(3, 6),
    };
  }, [selected]);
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

const ObsAvatarRow = memo(function ObsAvatarRow({
  character,
  score,
  wEngineScore,
  accent,
  engineAccent,
  showEngines,
}) {
  const wEngine = getDefaultWEngineForCharacter(character.name);
  const isLimited = !DEFAULT_SELECTED.includes(character.name);
  const charBorder = isLimited ? accent : "rgb(0 0 0)";
  const showEngine = showEngines && Boolean(wEngine?.image) && isLimited;
  const engineBorder = isLimited && engineAccent ? engineAccent : charBorder;
  const engineAccentFill = isLimited && engineAccent ? engineAccent : accent;
  const rank = isLimited ? getObsCharacterRank(character.name) : null;
  const rankClass = rank ? `obs-rank-${rank.toLowerCase()}` : "";

  if (isLimited && showEngine) {
    return (
      <div className="avatar-row avatar-row--limited-pair">
        <div className={`limited-pair ${rankClass}`} style={{ "--pair-engine-border": engineBorder }}>
          <div className="limited-pair__stage">
            <div
              className={`avatar-shape avatar-shape--limited ${rankClass}`}
              style={{ "--shape-accent": accent, "--shape-border": charBorder }}
            >
              <img src={character.image} alt={character.name} />
            </div>
            <div
              className={`wengine-shape wengine-shape--overlay ${rankClass}`}
              style={{ "--shape-accent": engineAccentFill, "--shape-border": engineBorder }}
            >
              <img src={wEngine.image} alt="" className="wengine-inline" />
            </div>
          </div>
          <div className="limited-pair__counts">
            <div className="limited-pair__count-slot limited-pair__count-slot--char">
              <CountBadge value={score} />
            </div>
            <div className="limited-pair__count-slot limited-pair__count-slot--engine">
              <CountBadge value={wEngineScore} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="avatar-row">
      <div className={`avatar-stack ${isLimited ? rankClass : ""}`}>
        <div
          className={`avatar-shape ${isLimited ? `avatar-shape--limited ${rankClass}` : "avatar-shape--standard"}`}
          style={{ "--shape-accent": accent, "--shape-border": charBorder }}
        >
          <img src={character.image} alt={character.name} />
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

function getEngineKey(character) {
  return getDefaultWEngineForCharacter(character.name)?.id ?? "";
}

function getEngineImage(character) {
  return getDefaultWEngineForCharacter(character.name)?.image ?? "";
}

export default function Obs() {
  const { scores, selected } = useObsRemoteState();
  const { limitedChars, standardTop, standardBottom } = useObsCharacterGroups(selected);
  const rootRef = useRef(null);
  const statsRef = useRef(null);
  const avatarGroupRef = useRef(null);
  const [avatarFlow, setAvatarFlow] = useState("side");

  const obsConfig = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const scale = Number(params.get("scale") ?? "1");
    const gap = Number(params.get("gap") ?? "");
    const compact = params.get("compact") === "1" || params.get("compact") === "true";
    const stats = params.get("stats") !== "0" && params.get("stats") !== "false";
    const engines = params.get("engines") !== "0" && params.get("engines") !== "false";
    const animateRank = params.get("animate") === "1" || params.get("animate") === "true";

    return {
      scale: Number.isFinite(scale) && scale > 0 ? Math.min(2, Math.max(0.5, scale)) : 1,
      gap: Number.isFinite(gap) && gap > 0 ? Math.min(140, Math.max(8, gap)) : null,
      compact,
      stats,
      engines,
      animateRank,
    };
  }, []);

  useEffect(() => {
    document.body.classList.add("obs-overlay");
    return () => document.body.classList.remove("obs-overlay");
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

  useEffect(() => {
    const root = rootRef.current;
    const stats = statsRef.current;
    const avatarGroup = avatarGroupRef.current;
    if (!root || !stats || !avatarGroup || typeof ResizeObserver === "undefined") return;

    let frame = 0;
    const updateFlow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const statsRect = stats.getBoundingClientRect();
        const avatarRect = avatarGroup.getBoundingClientRect();
        const nextFlow = avatarRect.top >= statsRect.bottom - 2 ? "below" : "side";
        setAvatarFlow((current) => (current === nextFlow ? current : nextFlow));
      });
    };

    const observer = new ResizeObserver(updateFlow);
    observer.observe(root);
    observer.observe(stats);
    observer.observe(avatarGroup);
    window.addEventListener("resize", updateFlow);
    updateFlow();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", updateFlow);
    };
  }, [limitedChars.length, obsConfig.stats, standardBottom.length, standardTop.length]);

  const accentByName = useDominantColors(limitedChars, getItemName, getItemImage);
  const accentByEngineId = useDominantColors(limitedChars, getEngineKey, getEngineImage, obsConfig.engines);
  const winRate = useMemo(() => {
    const wins = Number(scores.win) || 0;
    const losses = Number(scores.lose) || 0;
    const total = wins + losses;
    return total > 0 ? Math.round((wins / total) * 100) : 0;
  }, [scores.lose, scores.win]);

  const renderAvatarRow = useCallback((character) => {
    const wEngine = getDefaultWEngineForCharacter(character.name);
    const isLimited = !DEFAULT_SELECTED.includes(character.name);
    const accent = isLimited ? (accentByName[character.name] ?? "rgb(220 220 220)") : "rgb(235 235 235)";
    const wEngineKey = wEngine?.id ? `we:${wEngine.id}` : null;

    return (
      <ObsAvatarRow
        key={character.name}
        character={character}
        score={scores[character.name] ?? 0}
        wEngineScore={wEngineKey ? scores[wEngineKey] ?? 0 : 0}
        accent={accent}
        engineAccent={wEngine?.id ? accentByEngineId[wEngine.id] : null}
        showEngines={obsConfig.engines}
      />
    );
  }, [accentByEngineId, accentByName, obsConfig.engines, scores]);

  return (
    <div ref={rootRef} className="match-ui" data-avatar-flow={avatarFlow}>
      {obsConfig.stats ? (
        <div ref={statsRef} className="match-stats">
          <div className="stat win">WIN: {scores.win ?? 0}</div>
          <div className="stat lose">LOSE: {scores.lose ?? 0}</div>
          <div className="stat rate">RATE: {winRate}%</div>
          <div className="stat multi">X2: {scores.noDoi ?? 0}</div>
          <div className="stat multi">X3: {scores.noBa ?? 0}</div>
          <div className="stat-credit">By Entering</div>
        </div>
      ) : null}

      <div ref={avatarGroupRef} className="avatar-group">
        <div className="limited-group" aria-label="Limited characters">
          {limitedChars.map(renderAvatarRow)}
        </div>

        <div className="standard-group" aria-label="Standard characters">
          <div className="avatar-rowset avatar-rowset--top">
            {standardTop.map(renderAvatarRow)}
          </div>
          <div className="avatar-rowset avatar-rowset--bottom">
            {standardBottom.map(renderAvatarRow)}
          </div>
        </div>
      </div>
    </div>
  );
}
