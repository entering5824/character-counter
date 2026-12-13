import { useState } from "react";
import { getCachedAssetUrl, handleImageFallback, handleImageLoad } from "../lib/assets.js";

/** @param {import("react").ImgHTMLAttributes<HTMLImageElement> & { fallbackLabel?: string, game?: string, slug?: string, kind?: string }} props */
export default function CachedImage({ src, alt = "", className = "", loading = "lazy", fallbackLabel, onError, onLoad, ...props }) {
  const [fallbackState, setFallbackState] = useState({ src, applied: false });
  const fallbackApplied = fallbackState.src === src && fallbackState.applied;
  const resolved = fallbackApplied ? getCachedAssetUrl("", fallbackLabel || alt) : getCachedAssetUrl(src, fallbackLabel || alt);

  return (
    <img
      key={src || "placeholder"}
      src={resolved}
      alt={alt}
      className={className}
      loading={loading}
      onLoad={(event) => {
        handleImageLoad(event);
        onLoad?.(event);
      }}
      onError={(event) => {
        handleImageFallback(event);
        setFallbackState({ src, applied: true });
        onError?.(event);
      }}
      data-fallback-applied={fallbackApplied ? "1" : "0"}
      data-original-src={src || ""}
      data-fallback-label={fallbackLabel || alt || "CC"}
      data-asset-state={fallbackApplied ? "error" : !src ? "fallback" : "remote"}
      decoding="async"
      {...props}
    />
  );
}
