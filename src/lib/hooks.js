import { useEffect, useState } from "react";
import {
  STORAGE_SELECTED,
  STORAGE_SCORES,
  STORAGE_W_ENGINES,
  DEFAULT_SELECTED,
  getDefaultScores,
} from "./constants.js";

export function useSelectedCharacters() {
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_SELECTED);
    if (raw) {
      try {
        const arr = JSON.parse(raw);
        setSelected(Array.isArray(arr) ? arr : DEFAULT_SELECTED);
      } catch {
        setSelected(DEFAULT_SELECTED);
      }
    } else {
      setSelected(DEFAULT_SELECTED);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_SELECTED, JSON.stringify(selected));
  }, [selected]);

  return [selected, setSelected];
}

export function useScores() {
  const [scores, setScores] = useState(getDefaultScores);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_SCORES);
    if (raw) {
      try {
        setScores((prev) => ({ ...getDefaultScores(), ...prev, ...JSON.parse(raw) }));
      } catch {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_SCORES, JSON.stringify(scores));
  }, [scores]);

  return [scores, setScores];
}

/** { [characterName]: wEngineId } */
export function useCharacterWEngines() {
  const [wEngines, setWEngines] = useState({});

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_W_ENGINES);
    if (raw) {
      try {
        setWEngines(JSON.parse(raw));
      } catch {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_W_ENGINES, JSON.stringify(wEngines));
  }, [wEngines]);

  return [wEngines, setWEngines];
}
