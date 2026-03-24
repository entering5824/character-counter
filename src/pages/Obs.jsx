import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SELECTED,
  getDefaultScores,
  AVAILABLE_CHARACTERS,
  getDefaultWEngineForCharacter,
  getObsCharacterRank,
  setCharacterWEnginesMapping,
} from "../lib/constants.js";
import { fetchState } from "../lib/stateApi.js";
import "./Obs.css";

const OPAQUE_ALPHA_MIN = 128;

function loadDominantOpaqueColor(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const size = 64;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let r = 0; let g = 0; let b = 0; let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] ?? 0;
          if (a < OPAQUE_ALPHA_MIN) continue;
          
          const pr = data[i];
          const pg = data[i + 1];
          const pb = data[i + 2];
          const max = Math.max(pr, pg, pb);
          const min = Math.min(pr, pg, pb);
          const chroma = max - min;
          
          // Loại bỏ các pixel quá tối hoặc quá sáng (trắng/đen)
          if (max < 30 || min > 225) continue;
          
          // Trọng số dồn vào độ rực rỡ (chroma) để lấy màu sống động, tránh bị pha xám bùn
          const weight = chroma > 15 ? chroma * chroma : 1;
          r += pr * weight;
          g += pg * weight;
          b += pb * weight;
          count += weight;
        }
        if (!count) return resolve(null);
        
        let r_out = r / count;
        let g_out = g / count;
        let b_out = b / count;
        
        // Tăng độ rực rỡ (saturation) lên 70%
        const luma = 0.299 * r_out + 0.587 * g_out + 0.114 * b_out;
        const factor = 1.7; // +70%
        
        r_out = Math.min(255, Math.max(0, luma + (r_out - luma) * factor));
        g_out = Math.min(255, Math.max(0, luma + (g_out - luma) * factor));
        b_out = Math.min(255, Math.max(0, luma + (b_out - luma) * factor));

        resolve(
          `rgb(${Math.round(r_out)} ${Math.round(g_out)} ${Math.round(b_out)})`,
        );
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function Obs() {
  const [scores, setScores] = useState(getDefaultScores);
  const [prevScores, setPrevScores] = useState(() => getDefaultScores());
  const [selected, setSelected] = useState(DEFAULT_SELECTED);
  const [accentByName, setAccentByName] = useState({});
  const [accentByEngineId, setAccentByEngineId] = useState({});

  const obsConfig = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const scale = Number(params.get("scale") ?? "1");
    const gap = Number(params.get("gap") ?? "");
    const compact = params.get("compact") === "1" || params.get("compact") === "true";
    const stats = params.get("stats") !== "0" && params.get("stats") !== "false";
    const engines = params.get("engines") !== "0" && params.get("engines") !== "false";
    return {
      scale: Number.isFinite(scale) && scale > 0 ? Math.min(2, Math.max(0.5, scale)) : 1,
      gap: Number.isFinite(gap) && gap > 0 ? Math.min(140, Math.max(8, gap)) : null,
      compact,
      stats,
      engines,
    };
  }, []);

  const readFromApi = () => {
    fetchState()
      .then((state) => {
        const apiScores = state?.main?.scores;
        if (apiScores && typeof apiScores === "object") {
          setScores((prev) => ({ ...getDefaultScores(), ...prev, ...apiScores }));
        }

        const apiSelected = state?.main?.selected;
        if (Array.isArray(apiSelected)) {
          setSelected(apiSelected);
        }

        setCharacterWEnginesMapping(state?.main?.characterWEngines ?? {});
      })
      .catch(() => {
        // Keep current state if API is unavailable.
      });
  };

  useEffect(() => {
    document.body.classList.add("obs-overlay");
    return () => document.body.classList.remove("obs-overlay");
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty("--obs-scale", String(obsConfig.scale));
    if (obsConfig.gap != null) document.documentElement.style.setProperty("--obs-gap", `${obsConfig.gap}px`);
    document.documentElement.dataset.obsCompact = obsConfig.compact ? "1" : "0";
    document.documentElement.dataset.obsEngines = obsConfig.engines ? "1" : "0";
  }, [obsConfig]);

  useEffect(() => {
    readFromApi();
    const interval = setInterval(readFromApi, 2500);
    return () => clearInterval(interval);
  }, []);

  const selectedChars = AVAILABLE_CHARACTERS.filter((c) => selected.includes(c.name));
  const limitedChars = selectedChars.filter((c) => !DEFAULT_SELECTED.includes(c.name));
  const standardChars = DEFAULT_SELECTED.map((name) => selectedChars.find((c) => c.name === name)).filter(Boolean);
  const standardTop = standardChars.slice(0, 3);
  const standardBottom = standardChars.slice(3, 6);

  useEffect(() => {
    setPrevScores(scores);
  }, [scores]);

  useEffect(() => {
    const missing = limitedChars.filter((c) => !accentByName[c.name]);
    if (missing.length === 0) return;

    let cancelled = false;

    (async () => {
      const entries = await Promise.all(missing.map(async (c) => [c.name, await loadDominantOpaqueColor(c.image)]));
      if (cancelled) return;
      setAccentByName((prev) => {
        const next = { ...prev };
        for (const [name, color] of entries) {
          if (color) next[name] = color;
        }
        return next;
      });
    })();

    return () => { cancelled = true; };
  }, [limitedChars, accentByName]);

  useEffect(() => {
    if (!obsConfig.engines) return;

    const seen = new Set();
    const toLoad = [];
    for (const c of limitedChars) {
      const we = getDefaultWEngineForCharacter(c.name);
      if (!we?.image || accentByEngineId[we.id] || seen.has(we.id)) continue;
      seen.add(we.id);
      toLoad.push(we);
    }
    if (toLoad.length === 0) return;

    let cancelled = false;

    (async () => {
      const entries = await Promise.all(toLoad.map(async (we) => [we.id, await loadDominantOpaqueColor(we.image)]));
      if (cancelled) return;
      setAccentByEngineId((prev) => {
        const next = { ...prev };
        for (const [id, color] of entries) {
          if (color) next[id] = color;
        }
        return next;
      });
    })();

    return () => { cancelled = true; };
  }, [limitedChars, obsConfig.engines, accentByEngineId]);

  const renderAvatarRow = (c) => {
    const wEngine = getDefaultWEngineForCharacter(c.name);
    const charValue = scores[c.name] ?? 0;
    const prev = prevScores[c.name] ?? 0;
    const increased = charValue > prev;
    const isLimited = !DEFAULT_SELECTED.includes(c.name);
    const accent = isLimited ? (accentByName[c.name] ?? "rgb(220 220 220)") : "rgb(235 235 235)";
    const charBorder = isLimited ? accent : "rgb(0 0 0)";
    const showEngine = obsConfig.engines && Boolean(wEngine?.image) && isLimited;

    const wEngineKey = wEngine?.id ? `we:${wEngine.id}` : null;
    const wEngineValue = wEngineKey ? scores[wEngineKey] ?? 0 : 0;
    const wEnginePrev = wEngineKey ? prevScores[wEngineKey] ?? 0 : 0;
    const wEngineIncreased = wEngineValue > wEnginePrev;
    const engineAccent = wEngine?.id ? accentByEngineId[wEngine.id] : null;
    const engineBorder =
      isLimited && engineAccent ? engineAccent : charBorder;
    const engineAccentFill =
      isLimited && engineAccent ? engineAccent : accent;

    const rank = isLimited ? getObsCharacterRank(c.name) : null;
    const rankClass = rank ? `obs-rank-${rank.toLowerCase()}` : "";

    if (isLimited && showEngine) {
      return (
        <div key={c.name} className="avatar-row avatar-row--limited-pair">
          <div
            className={`limited-pair ${rankClass}`}
            style={{ "--pair-engine-border": engineBorder }}
          >
            <div className="limited-pair__stage">
              <div
                className={`avatar-shape avatar-shape--limited ${rankClass}`}
                style={{ "--shape-accent": accent, "--shape-border": charBorder }}
              >
                <img src={c.image} alt={c.name} />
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
                <span className={`obs-count-badge ${increased ? "pop" : ""}`}>{charValue}</span>
              </div>
              <div className="limited-pair__count-slot limited-pair__count-slot--engine">
                <span className={`obs-count-badge ${wEngineIncreased ? "pop" : ""}`}>{wEngineValue}</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div key={c.name} className="avatar-row">
        <div className={`avatar-stack ${isLimited ? rankClass : ""}`}>
          <div
            className={`avatar-shape ${isLimited ? `avatar-shape--limited ${rankClass}` : "avatar-shape--standard"}`}
            style={{ "--shape-accent": accent, "--shape-border": charBorder }}
          >
            <img src={c.image} alt={c.name} />
          </div>
          <span className={`obs-count-badge ${increased ? "pop" : ""}`}>{charValue}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="match-ui">
      {obsConfig.stats ? (
        <div className="match-stats">
          <div className="stat win">WIN: {scores.win ?? 0}</div>
          <div className="stat lose">LOSE: {scores.lose ?? 0}</div>
          <div className="stat multi">X2: {scores.noDoi ?? 0}</div>
          <div className="stat multi">X3: {scores.noBa ?? 0}</div>
          <div style={{color: "black", fontSize: "10px"}}>By Entering</div>
        </div>
      ) : null}

      <div className="avatar-group">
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
