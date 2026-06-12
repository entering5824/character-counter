import { useEffect, useState } from "react";
import {
  STORAGE_SELECTED,
  STORAGE_SCORES,
  STORAGE_UNIQUE_W_ENGINES,
  DEFAULT_SELECTED,
  setCharacterWEnginesMapping,
} from "./constants.js";
import { normalizeScores, normalizeSelected } from "./scoreUtils.js";
import { fetchState, patchCount, patchMain } from "./stateApi.js";

export function useSelectedCharacters() {
  const [isSelectedHydrated, setIsSelectedHydrated] = useState(false);
  const [selected, setSelected] = useState(() => {
    const raw = localStorage.getItem(STORAGE_SELECTED);
    if (!raw) return DEFAULT_SELECTED;

    try {
      const arr = JSON.parse(raw);
      return normalizeSelected(arr);
    } catch {
      return DEFAULT_SELECTED;
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_SELECTED, JSON.stringify(selected));
  }, [selected]);

  useEffect(() => {
    let mounted = true;
    fetchState()
      .then((state) => {
        if (!mounted) return;
        const fromApi = state?.main?.selected;
        if (Array.isArray(fromApi)) {
          const normalized = normalizeSelected(fromApi);
          setSelected(normalized);
          localStorage.setItem(STORAGE_SELECTED, JSON.stringify(normalized));
        }
        setCharacterWEnginesMapping(state?.main?.characterWEngines ?? {});
      })
      .catch(() => {
        // Keep local fallback if API is unavailable.
      })
      .finally(() => {
        if (mounted) setIsSelectedHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isSelectedHydrated) return;
    patchMain({ selected }).catch(() => {
      // Keep local fallback if API is unavailable.
    });
  }, [selected, isSelectedHydrated]);

  return [selected, setSelected];
}

export function useScores() {
  const [isScoresHydrated, setIsScoresHydrated] = useState(false);
  const [scores, setScores] = useState(() => {
    const raw = localStorage.getItem(STORAGE_SCORES);
    if (!raw) return normalizeScores({});

    try {
      const parsed = JSON.parse(raw);
      return normalizeScores(parsed);
    } catch {
      return normalizeScores({});
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_SCORES, JSON.stringify(scores));
  }, [scores]);

  useEffect(() => {
    let mounted = true;
    fetchState()
      .then((state) => {
        if (!mounted) return;
        const fromApi = state?.main?.scores;
        if (fromApi && typeof fromApi === "object") {
          const normalized = normalizeScores(fromApi);
          setScores(normalized);
          localStorage.setItem(STORAGE_SCORES, JSON.stringify(normalized));
        }
        setCharacterWEnginesMapping(state?.main?.characterWEngines ?? {});
      })
      .catch(() => {
        // Keep local fallback if API is unavailable.
      })
      .finally(() => {
        if (mounted) setIsScoresHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isScoresHydrated) return;
    patchMain({ scores }).catch(() => {
      // Keep local fallback if API is unavailable.
    });

    patchCount({
      win: Number(scores.win ?? 0),
      lose: Number(scores.lose ?? 0),
      x2: Number(scores.noDoi ?? 0),
      x3: Number(scores.noBa ?? 0),
    }).catch(() => {
      // Keep local fallback if API is unavailable.
    });
  }, [scores, isScoresHydrated]);

  return [scores, setScores];
}

export function useUniqueWEngines() {
  const [unique, setUnique] = useState(() => {
    const raw = localStorage.getItem(STORAGE_UNIQUE_W_ENGINES);
    if (raw === "true") return true;
    if (raw === "false") return false;
    return false;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_UNIQUE_W_ENGINES, JSON.stringify(unique));
  }, [unique]);

  return [unique, setUnique];
}
