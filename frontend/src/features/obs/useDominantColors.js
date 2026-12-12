import { useEffect, useMemo, useState } from "react";
import { OBS_CONFIG } from "@/shared/config/obs.js";

const dominantColorCache = new Map();
const MAX_COLOR_CACHE = 256;

function loadDominantOpaqueColor(src) {
  if (dominantColorCache.has(src)) return dominantColorCache.get(src);

  const pending = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timeout = window.setTimeout(() => finish(null), 8_000);
    const finish = (color) => {
      window.clearTimeout(timeout);
      img.onload = null;
      img.onerror = null;
      resolve(color);
    };
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const size = OBS_CONFIG.dominantColorSampleSize;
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
          if (a < OBS_CONFIG.opaqueAlphaMin) continue;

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

        if (!count) return finish(null);

        let rOut = r / count;
        let gOut = g / count;
        let bOut = b / count;
        const luma = 0.299 * rOut + 0.587 * gOut + 0.114 * bOut;

        rOut = Math.min(255, Math.max(0, luma + (rOut - luma) * OBS_CONFIG.dominantColorSaturation));
        gOut = Math.min(255, Math.max(0, luma + (gOut - luma) * OBS_CONFIG.dominantColorSaturation));
        bOut = Math.min(255, Math.max(0, luma + (bOut - luma) * OBS_CONFIG.dominantColorSaturation));

        finish(`rgb(${Math.round(rOut)} ${Math.round(gOut)} ${Math.round(bOut)})`);
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = src;
  });

  if (dominantColorCache.size >= MAX_COLOR_CACHE) dominantColorCache.delete(dominantColorCache.keys().next().value);
  dominantColorCache.set(src, pending);
  // Failed downloads must not poison the shared cache forever.
  void pending.then((color) => {
    if (color === null && dominantColorCache.get(src) === pending) dominantColorCache.delete(src);
  });
  return pending;
}

export function useDominantColors(items, getKey, getSrc, enabled = true) {
  const [sampledColors, setSampledColors] = useState(() => new Map());

  useEffect(() => {
    if (!enabled) return;

    const missing = [];
    const seen = new Set();
    for (const item of items) {
      const src = getSrc(item);
      if (!src || sampledColors.has(src) || seen.has(src)) continue;
      seen.add(src);
      missing.push(src);
    }
    if (!missing.length) return;

    let cancelled = false;

    let idleHandle = null;
    let timeoutHandle = null;

    const sample = async () => {
      // Keep color extraction off the critical path without starting every image
      // decode at once. Small batches reduce decode spikes in long-lived OBS
      // browser sources while still filling accent colors quickly.
      const entries = [];
      const batchSize = 3;
      for (let index = 0; index < missing.length && !cancelled; index += batchSize) {
        const batch = missing.slice(index, index + batchSize);
        const resolved = await Promise.all(batch.map(async (src) => [src, await loadDominantOpaqueColor(src)]));
        entries.push(...resolved);
        if (!cancelled && index + batchSize < missing.length) {
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
      }
      if (cancelled) return;
      setSampledColors((prev) => {
        const next = new Map(prev);
        for (const [src, color] of entries) next.set(src, color);
        // Retain current roster only; old roster images belong in the bounded shared cache.
        const currentSources = new Set(items.map(getSrc));
        for (const src of next.keys()) if (!currentSources.has(src)) next.delete(src);
        return next;
      });
    };

    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(() => void sample(), { timeout: 240 });
    } else {
      timeoutHandle = window.setTimeout(() => void sample(), 0);
    }

    return () => {
      cancelled = true;
      if (idleHandle != null && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleHandle);
      if (timeoutHandle != null) window.clearTimeout(timeoutHandle);
    };
  }, [enabled, getSrc, items, sampledColors]);

  return useMemo(() => {
    if (!enabled) return {};
    const colors = Object.create(null);
    for (const item of items) {
      const key = getKey(item);
      const color = sampledColors.get(getSrc(item));
      if (key && color) colors[key] = color;
    }
    return colors;
  }, [enabled, getKey, getSrc, items, sampledColors]);
}

