import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clearDashboardTimeline,
  readDashboardTimeline,
  recordDashboardAction,
  redoDashboardTimeline,
  undoDashboardTimeline,
} from "./dashboardTimeline.js";

export function useDashboardTimeline({ scope, setScores }) {
  const scopeKey = `${String(scope?.owner || "local").toLowerCase()}:${String(scope?.game || scope?.gameId || "zzz").toLowerCase()}`;
  const [state, setState] = useState(() => ({ scopeKey, value: readDashboardTimeline(scope) }));
  const stateRef = useRef(state);
  const timeline = state.scopeKey === scopeKey ? state.value : readDashboardTimeline(scope);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const getCurrentTimeline = useCallback(() => (
    stateRef.current.scopeKey === scopeKey ? stateRef.current.value : readDashboardTimeline(scope)
  ), [scope, scopeKey]);

  const commitTimeline = useCallback((nextTimeline) => {
    const nextState = { scopeKey, value: nextTimeline };
    stateRef.current = nextState;
    setState(nextState);
    return nextTimeline;
  }, [scopeKey]);

  const record = useCallback((before, after, meta = {}) => {
    const next = recordDashboardAction(scope, getCurrentTimeline(), { before, after, ...meta });
    commitTimeline(next);
    return next.past.at(-1) || null;
  }, [commitTimeline, getCurrentTimeline, scope]);

  const undo = useCallback(() => {
    const result = undoDashboardTimeline(scope, getCurrentTimeline());
    if (!result.action || !result.scores) return null;
    commitTimeline(result.timeline);
    setScores(result.scores);
    return result.action;
  }, [commitTimeline, getCurrentTimeline, scope, setScores]);

  const redo = useCallback(() => {
    const result = redoDashboardTimeline(scope, getCurrentTimeline());
    if (!result.action || !result.scores) return null;
    commitTimeline(result.timeline);
    setScores(result.scores);
    return result.action;
  }, [commitTimeline, getCurrentTimeline, scope, setScores]);

  const restore = useCallback((currentScores, targetScores, meta = {}) => {
    const action = record(currentScores, targetScores, {
      type: "restore",
      label: "Khôi phục mốc lịch sử",
      ...meta,
      groupKey: null,
    });
    if (!action) return null;
    setScores(targetScores);
    return action;
  }, [record, setScores]);

  const clear = useCallback(() => {
    commitTimeline(clearDashboardTimeline(scope));
  }, [commitTimeline, scope]);

  return useMemo(() => ({
    past: timeline.past,
    future: timeline.future,
    actions: [...timeline.past].reverse(),
    undoCount: timeline.past.length,
    redoCount: timeline.future.length,
    record,
    undo,
    redo,
    restore,
    clear,
  }), [clear, record, redo, restore, timeline.future, timeline.past, undo]);
}
