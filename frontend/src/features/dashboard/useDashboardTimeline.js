import { customCounterId } from "../../../../shared/counters/customCounters.js";
import { translate } from "../../shared/i18n/language.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyScoreDelta } from "@/shared/lib/scoreUtils.js";
import { diffScoreMutations } from "./counterMutationQueue.js";
import {
  clearDashboardTimeline,
  readDashboardTimeline,
  recordDashboardAction,
  redoDashboardTimeline,
  scopeStorageKey,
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

  useEffect(() => {
    const key = scopeStorageKey(scope);
    const refresh = (event) => {
      if (event.key === key || event.key === null) commitTimeline(readDashboardTimeline(scope));
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [commitTimeline, scope]);

  const record = useCallback((before, after, meta = {}) => {
    const next = recordDashboardAction(scope, getCurrentTimeline(), { before, after, ...meta });
    commitTimeline(next);
    return next.past.at(-1) || null;
  }, [commitTimeline, getCurrentTimeline, scope]);

  const replay = useCallback((direction) => {
    const history = getCurrentTimeline();
    const action = (direction < 0 ? history.past : history.future).at(-1);
    if (!action) return null;
    // Rebase only this action's changes onto the latest server/queued scores.
    const changes = diffScoreMutations(action.before, action.after)
      .filter(({ key }) => action.type !== "score" || !action.meta.key || key === action.meta.key || (customCounterId(key) !== null && customCounterId(key) === customCounterId(action.meta.key)));
    let replayed;
    const applied = setScores(current => {
      const result = changes.reduce(
        (scores, { key, delta }) => applyScoreDelta(scope.game, scores, key, direction * delta),
        current,
      );
      // After an external edit, the score bounds can limit the actual change.
      // The inverse must only replay the part that was applied.
      replayed = direction < 0 ? { before: result, after: current } : { before: current, after: result };
      return result;
    });
    if (!applied) return null;
    const move = direction < 0 ? undoDashboardTimeline : redoDashboardTimeline;
    commitTimeline(move(scope, history, replayed).timeline);
    return action;
  }, [commitTimeline, getCurrentTimeline, scope, setScores]);

  const undo = useCallback(() => replay(-1), [replay]);
  const redo = useCallback(() => replay(1), [replay]);

  const restore = useCallback((currentScores, targetScores, meta = {}) => {
    if (!setScores(targetScores)) return null;
    const action = record(currentScores, targetScores, {
      type: "restore",
      label: translate("Khôi phục mốc lịch sử"),
      ...meta,
      groupKey: null,
    });
    if (!action) return null;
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
