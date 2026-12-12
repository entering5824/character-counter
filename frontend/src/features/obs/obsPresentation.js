import { useEffect, useMemo, useState } from "react";

export function characterKey(character) {
  return character?.slug || character?.name || "";
}

export function useObsCharacterGroups(selected, catalog) {
  return useMemo(() => {
    const byKey = new Map(catalog.availableCharacters.map((character) => [characterKey(character), character]));
    const selectedChars = [...new Set(selected)].map((key) => byKey.get(key)).filter(Boolean);
    const limitedChars = selectedChars.filter((character) => character.poolType !== "standard");
    const standardChars = selectedChars.filter((character) => character.poolType === "standard");

    return { selectedChars, limitedChars, standardChars };
  }, [catalog, selected]);
}

function formatFreshnessAge(ageMs) {
  if (!Number.isFinite(ageMs) || ageMs < 0) return "";
  if (ageMs < 60_000) return `${Math.max(1, Math.floor(ageMs / 1_000))}s`;
  if (ageMs < 3_600_000) return `${Math.floor(ageMs / 60_000)}m`;
  return `${Math.floor(ageMs / 3_600_000)}h`;
}

function getFreshnessTickDelay(ageMs) {
  if (!Number.isFinite(ageMs) || ageMs < 15_000) return 1_000;
  if (ageMs < 60_000) return 5_000;
  if (ageMs < 5 * 60_000) return 15_000;
  return 30_000;
}

export function useFreshness(lastSyncedAt, connectionState) {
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

  return { label, tone };
}

export function useConnectionRecovery(connectionState, lastRecoveredAt) {
  const [expiredRecoveryAt, setExpiredRecoveryAt] = useState(null);
  useEffect(() => {
    if (connectionState !== "live" || !lastRecoveredAt) return undefined;
    const remaining = Math.max(0, 1_800 - (Date.now() - lastRecoveredAt));
    const timer = window.setTimeout(() => setExpiredRecoveryAt(lastRecoveredAt), remaining);
    return () => window.clearTimeout(timer);
  }, [connectionState, lastRecoveredAt]);

  return connectionState === "live" && lastRecoveredAt != null && expiredRecoveryAt !== lastRecoveredAt;
}
