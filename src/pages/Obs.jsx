import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SELECTED,
  getDefaultScores,
  AVAILABLE_CHARACTERS,
  getDefaultWEngineForCharacter,
  setCharacterWEnginesMapping,
} from "../lib/constants.js";
import { fetchState } from "../lib/stateApi.js";
import "./Obs.css";

export default function Obs() {
  const [scores, setScores] = useState(getDefaultScores);
  const [prevScores, setPrevScores] = useState(() => getDefaultScores());
  const [selected, setSelected] = useState(DEFAULT_SELECTED);
  const [accentByName, setAccentByName] = useState({});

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

    const loadColor = (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            const size = 16;
            canvas.width = size;
            canvas.height = size;
            ctx.drawImage(img, 0, 0, size, size);
            const { data } = ctx.getImageData(0, 0, size, size);
            let r = 0; let g = 0; let b = 0; let count = 0;
            for (let i = 0; i < data.length; i += 4) {
              const a = data[i + 3] ?? 0;
              if (a < 32) continue;
              r += data[i];
              g += data[i + 1];
              b += data[i + 2];
              count += 1;
            }
            if (!count) return resolve(null);
            r = Math.round(r / count);
            g = Math.round(g / count);
            b = Math.round(b / count);
            resolve(`rgb(${r} ${g} ${b})`);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = src;
      });

    (async () => {
      const entries = await Promise.all(missing.map(async (c) => [c.name, await loadColor(c.image)]));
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

  const renderAvatarRow = (c) => {
    const wEngine = getDefaultWEngineForCharacter(c.name);
    const charValue = scores[c.name] ?? 0;
    const prev = prevScores[c.name] ?? 0;
    const increased = charValue > prev;
    const isLimited = !DEFAULT_SELECTED.includes(c.name);
    const accent = isLimited ? (accentByName[c.name] ?? "rgb(220 220 220)") : "rgb(235 235 235)";
    const border = isLimited ? accent : "rgba(255, 255, 255, 0.92)";
    const showEngine = obsConfig.engines && Boolean(wEngine?.image) && isLimited;

    const wEngineKey = wEngine?.id ? `we:${wEngine.id}` : null;
    const wEngineValue = wEngineKey ? scores[wEngineKey] ?? 0 : 0;

    return (
      <div key={c.name} className="avatar-row">
        <div
          className={`avatar-shape ${isLimited ? "avatar-shape--limited" : "avatar-shape--standard"}`}
          style={{ "--shape-accent": accent, "--shape-border": border }}
        >
          <img src={c.image} alt={c.name} />
        </div>
        {showEngine && (
          <div
            className={`wengine-shape ${isLimited ? "wengine-shape--limited" : "wengine-shape--standard"}`}
            style={{ "--shape-accent": accent, "--shape-border": border }}
          >
            <img src={wEngine.image} alt="" className="wengine-inline" />
            <div className="wengine-count">{wEngineValue}</div>
          </div>
        )}
        <div className={`count ${increased ? "pop" : ""}`}>{charValue}</div>
      </div>
    );
  };

  return (
    <div className="match-ui">
      {obsConfig.stats ? (
        <div className="match-stats">
          <div className="stat win">WIN: {scores.win ?? 0}</div>
          <div className="stat lose">LOSE: {scores.lose ?? 0}</div>
          <div className="stat multi">
            X2: {scores.noDoi ?? 0} | X3: {scores.noBa ?? 0}
          </div>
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
