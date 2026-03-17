import { useEffect, useState } from "react";
import {
  STORAGE_SCORES,
  STORAGE_SELECTED,
  STORAGE_W_ENGINES,
  DEFAULT_SELECTED,
  getDefaultScores,
  AVAILABLE_CHARACTERS,
  getWEngineById,
} from "../lib/constants.js";
import "./Obs.css";

const weKey = (id) => `we:${id}`;

export default function Obs() {
  const [scores, setScores] = useState(getDefaultScores);
  const [selected, setSelected] = useState(DEFAULT_SELECTED);
  const [wEngines, setWEngines] = useState({});

  const readFromStorage = () => {
    try {
      const rawS = localStorage.getItem(STORAGE_SCORES);
      if (rawS) setScores((prev) => ({ ...getDefaultScores(), ...prev, ...JSON.parse(rawS) }));
    } catch {}
    try {
      const rawC = localStorage.getItem(STORAGE_SELECTED);
      if (rawC) {
        const arr = JSON.parse(rawC);
        if (Array.isArray(arr)) setSelected(arr);
      }
    } catch {}
    try {
      const rawW = localStorage.getItem(STORAGE_W_ENGINES);
      if (rawW) setWEngines(JSON.parse(rawW));
    } catch {}
  };

  useEffect(() => {
    document.body.classList.add("obs-overlay");
    return () => document.body.classList.remove("obs-overlay");
  }, []);

  useEffect(() => {
    readFromStorage();
    const interval = setInterval(readFromStorage, 400);
    return () => clearInterval(interval);
  }, []);

  const selectedChars = AVAILABLE_CHARACTERS.filter((c) => selected.includes(c.name));

  return (
    <div className="match-ui">
      <div className="match-stats">
        <div className="stat win">WIN: {scores.win ?? 0}</div>
        <div className="stat lose">LOSE: {scores.lose ?? 0}</div>
        <div className="stat multi">X2: {scores.noDoi ?? 0}  X3: {scores.noBa ?? 0}</div>
      </div>

      <div className="avatar-list">
        {selectedChars.map((c) => {
          const wEngine = getWEngineById(wEngines[c.name]);
          return (
            <div key={c.name} className="avatar-item">
              <div className="avatar-item__char">
                <div className="avatar">
                  <img src={c.image} alt={c.name} />
                </div>
                <span className="count">{scores[c.name] ?? 0}</span>
              </div>
              {wEngine && (
                <div className="avatar-item__wengine">
                  <img src={wEngine.image} alt="" className="avatar-item__wengine-img" />
                  <span className="count">{scores[weKey(wEngine.id)] ?? 0}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
