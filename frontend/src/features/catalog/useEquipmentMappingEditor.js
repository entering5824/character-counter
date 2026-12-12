import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setCharacterEquipmentMapping } from "@/shared/lib/games/catalog.js";
import {
  applyEquipmentMappingOperations,
  buildEquipmentMappingOperations,
  clearEquipmentMappingDraft,
  hydrateEquipmentMapping,
  readEquipmentMappingDraft,
  writeEquipmentMappingDraft,
} from "./equipmentMappingDraft.js";
import { fetchEquipmentLinks, patchEquipmentLinks } from "@/shared/api/catalogApi.js";

const DEFAULT_AUTOSAVE_DELAY = 850;

function isAbortError(error) {
  return error?.name === "AbortError" || String(error?.message || "").toLowerCase().includes("aborted");
}

export function useEquipmentMappingEditor({
  gameId,
  characterNames,
  defaultMapping = {},
  autosaveDelay = DEFAULT_AUTOSAVE_DELAY,
  enabled = true,
}) {
  const namesKey = useMemo(() => [...characterNames].sort().join("\u0000"), [characterNames]);
  const names = useMemo(() => namesKey ? namesKey.split("\u0000") : [], [namesKey]);
  const [draftMapping, setDraftMapping] = useState({});
  const [savedMapping, setSavedMapping] = useState({});
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [conflictCount, setConflictCount] = useState(0);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [retryAttempt, setRetryAttempt] = useState(0);

  const draftRef = useRef(draftMapping);
  const savedRef = useRef(savedMapping);
  const revisionRef = useRef(revision);
  const activeSaveRef = useRef(null);
  const loadControllerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    draftRef.current = draftMapping;
  }, [draftMapping]);
  useEffect(() => {
    savedRef.current = savedMapping;
  }, [savedMapping]);
  useEffect(() => {
    revisionRef.current = revision;
  }, [revision]);
  useEffect(() => () => {
    mountedRef.current = false;
    activeSaveRef.current?.controller.abort();
    loadControllerRef.current?.abort();
  }, []);

  const pendingOperations = useMemo(
    () => buildEquipmentMappingOperations(savedMapping, draftMapping, names),
    [draftMapping, names, savedMapping],
  );
  const dirty = pendingOperations.length > 0;

  const persistDraft = useCallback((nextSaved, nextDraft, nextRevision) => {
    const operations = buildEquipmentMappingOperations(nextSaved, nextDraft, names);
    if (operations.length === 0) {
      clearEquipmentMappingDraft(gameId);
      return;
    }
    writeEquipmentMappingDraft(gameId, {
      baseRevision: nextRevision,
      savedMapping: nextSaved,
      draftMapping: nextDraft,
    });
  }, [gameId, names]);

  const load = useCallback(async () => {
    if (!enabled) {
      loadControllerRef.current?.abort();
      activeSaveRef.current?.controller.abort();
      const fallback = hydrateEquipmentMapping(defaultMapping, names, {});
      savedRef.current = fallback;
      draftRef.current = fallback;
      revisionRef.current = 0;
      setSavedMapping(fallback);
      setDraftMapping(fallback);
      setRevision(0);
      setLoading(false);
      setSaving(false);
      setError(null);
      return { ok: true, skipped: true };
    }
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const payload = await fetchEquipmentLinks(gameId, { signal: controller.signal });
      const serverRevision = Math.max(0, Math.trunc(Number(payload?.revision) || 0));
      const fallback = serverRevision === 0 ? defaultMapping : {};
      const serverMapping = hydrateEquipmentMapping(payload?.mapping, names, fallback);
      const persisted = readEquipmentMappingDraft(gameId);
      let nextDraft = serverMapping;

      if (persisted) {
        const localOperations = buildEquipmentMappingOperations(
          persisted.savedMapping,
          persisted.draftMapping,
          names,
        );
        nextDraft = applyEquipmentMappingOperations(serverMapping, localOperations);
        nextDraft = hydrateEquipmentMapping(nextDraft, names, {});
      }

      if (!mountedRef.current || controller.signal.aborted) return;
      savedRef.current = serverMapping;
      draftRef.current = nextDraft;
      revisionRef.current = serverRevision;
      setSavedMapping(serverMapping);
      setDraftMapping(nextDraft);
      setRevision(serverRevision);
      setLastSavedAt(payload?.updatedAt ?? null);
      setCharacterEquipmentMapping(gameId, nextDraft);
      persistDraft(serverMapping, nextDraft, serverRevision);
    } catch (loadError) {
      if (!isAbortError(loadError) && mountedRef.current) setError(loadError);
    } finally {
      if (mountedRef.current && loadControllerRef.current === controller) setLoading(false);
    }
  }, [defaultMapping, enabled, gameId, names, persistDraft]);

  useEffect(() => {
    load().catch(() => {});
    return () => loadControllerRef.current?.abort();
  }, [load]);

  const save = useCallback(async ({ force = false } = {}) => {
    if (!enabled) return { ok: true, skipped: true };
    const requestSaved = savedRef.current;
    const requestDraft = draftRef.current;
    const operations = buildEquipmentMappingOperations(requestSaved, requestDraft, names);
    if (operations.length === 0) return { ok: true, skipped: true };

    if (activeSaveRef.current) {
      if (!force) return activeSaveRef.current.promise;
      activeSaveRef.current.controller.abort();
    }

    const controller = new AbortController();
    const expectedRevision = revisionRef.current;
    const requestId = Symbol("equipment-save");
    setSaving(true);
    setError(null);

    const promise = patchEquipmentLinks(gameId, { expectedRevision, operations }, { signal: controller.signal })
      .then((payload) => {
        if (!mountedRef.current || activeSaveRef.current?.requestId !== requestId) return payload;
        const serverRevision = Math.max(0, Math.trunc(Number(payload?.revision) || expectedRevision + 1));
        const serverMapping = hydrateEquipmentMapping(payload?.mapping, names, {});
        const editsAfterRequest = buildEquipmentMappingOperations(requestDraft, draftRef.current, names);
        const rebasedDraft = hydrateEquipmentMapping(
          applyEquipmentMappingOperations(serverMapping, editsAfterRequest),
          names,
          {},
        );

        savedRef.current = serverMapping;
        draftRef.current = rebasedDraft;
        revisionRef.current = serverRevision;
        setSavedMapping(serverMapping);
        setDraftMapping(rebasedDraft);
        setRevision(serverRevision);
        setLastSavedAt(payload?.updatedAt ?? new Date().toISOString());
        setRetryAttempt(0);
        setCharacterEquipmentMapping(gameId, rebasedDraft);
        persistDraft(serverMapping, rebasedDraft, serverRevision);
        return payload;
      })
      .catch((saveError) => {
        if (!mountedRef.current || activeSaveRef.current?.requestId !== requestId) throw saveError;
        if (isAbortError(saveError)) return { ok: false, aborted: true };

        if (saveError?.status === 409 && saveError?.payload) {
          const latestRevision = Math.max(0, Math.trunc(Number(saveError.payload.revision) || 0));
          const latestMapping = hydrateEquipmentMapping(saveError.payload.mapping, names, {});
          const localOperations = buildEquipmentMappingOperations(requestSaved, draftRef.current, names);
          const rebasedDraft = hydrateEquipmentMapping(
            applyEquipmentMappingOperations(latestMapping, localOperations),
            names,
            {},
          );

          savedRef.current = latestMapping;
          draftRef.current = rebasedDraft;
          revisionRef.current = latestRevision;
          setSavedMapping(latestMapping);
          setDraftMapping(rebasedDraft);
          setRevision(latestRevision);
          setConflictCount((value) => value + 1);
          setRetryAttempt(0);
          setError(saveError);
          setCharacterEquipmentMapping(gameId, rebasedDraft);
          persistDraft(latestMapping, rebasedDraft, latestRevision);
          return { ok: false, conflict: true };
        }

        setError(saveError);
        setRetryAttempt((value) => Math.min(6, value + 1));
        persistDraft(savedRef.current, draftRef.current, revisionRef.current);
        return { ok: false, error: saveError };
      })
      .finally(() => {
        if (mountedRef.current && activeSaveRef.current?.requestId === requestId) {
          activeSaveRef.current = null;
          setSaving(false);
        }
      });

    activeSaveRef.current = { requestId, controller, promise, requestDraft };
    return promise;
  }, [enabled, gameId, names, persistDraft]);

  useEffect(() => {
    if (!enabled || !dirty || loading || saving) return undefined;
    const delay = error
      ? Math.min(30_000, autosaveDelay * (2 ** Math.min(retryAttempt, 5)))
      : autosaveDelay;
    const timer = window.setTimeout(() => {
      save().catch(() => {});
    }, delay);
    return () => window.clearTimeout(timer);
  }, [autosaveDelay, dirty, draftMapping, enabled, error, loading, retryAttempt, save, saving]);

  useEffect(() => {
    if (!enabled || !saving || !activeSaveRef.current) return;
    if (activeSaveRef.current.requestDraft === draftMapping) return;
    activeSaveRef.current.controller.abort();
  }, [draftMapping, enabled, saving]);

  useEffect(() => {
    if (!enabled || !dirty) return undefined;
    const onOnline = () => save({ force: true }).catch(() => {});
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [dirty, enabled, save]);

  useEffect(() => {
    if (!enabled || !dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, enabled]);

  const updateCharacter = useCallback((character, equipmentId) => {
    setDraftMapping((current) => {
      const next = { ...current, [character]: String(equipmentId || "") };
      draftRef.current = next;
      setCharacterEquipmentMapping(gameId, next);
      persistDraft(savedRef.current, next, revisionRef.current);
      return next;
    });
  }, [gameId, persistDraft]);

  const replaceDraft = useCallback((nextValue) => {
    const next = hydrateEquipmentMapping(nextValue, names, {});
    draftRef.current = next;
    setDraftMapping(next);
    setCharacterEquipmentMapping(gameId, next);
    persistDraft(savedRef.current, next, revisionRef.current);
  }, [gameId, names, persistDraft]);

  const updateMany = useCallback((updates) => {
    setDraftMapping((current) => {
      const next = { ...current };
      for (const [character, equipmentId] of Object.entries(updates ?? {})) {
        if (!names.includes(character)) continue;
        next[character] = String(equipmentId || "");
      }
      draftRef.current = next;
      setCharacterEquipmentMapping(gameId, next);
      persistDraft(savedRef.current, next, revisionRef.current);
      return next;
    });
  }, [gameId, names, persistDraft]);

  const discard = useCallback(() => {
    activeSaveRef.current?.controller.abort();
    const next = savedRef.current;
    draftRef.current = next;
    setDraftMapping(next);
    setError(null);
    setCharacterEquipmentMapping(gameId, next);
    clearEquipmentMappingDraft(gameId);
  }, [gameId]);

  return {
    mappingDraft: draftMapping,
    mappingRevision: revision,
    pendingOperations,
    pendingCount: pendingOperations.length,
    dirty,
    loading,
    saving,
    error,
    conflictCount,
    lastSavedAt,
    retryAttempt,
    updateCharacter,
    updateMany,
    replaceDraft,
    saveNow: () => save({ force: true }),
    retry: () => save({ force: true }),
    discard,
    reload: load,
  };
}
