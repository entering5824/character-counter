import { getCachedAssetUrl, handleImageFallback, handleImageLoad } from "../lib/assets.js";

export default function CachedImage({ src, alt = "", className = "", loading = "lazy", fallbackLabel, onError, onLoad, ...props }) {
  const resolved = getCachedAssetUrl(src, fallbackLabel || alt);
  return (
    <img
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
        onError?.(event);
      }}
      data-original-src={src || ""}
      data-fallback-label={fallbackLabel || alt || "CC"}
      data-asset-state={resolved === src ? "remote" : "fallback"}
      decoding="async"
      {...props}
    />
  );
}
