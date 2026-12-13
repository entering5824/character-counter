import CachedImage from "./CachedImage.jsx";

/** @param {import("react").ImgHTMLAttributes<HTMLImageElement> & { fallbackLabel?: string, game?: string, slug?: string, kind?: string }} props */
export function AssetImage({
  src,
  alt,
  fallbackLabel,
  className = "",
  loading = "lazy",
  ...props
}) {
  return (
    <CachedImage
      src={src}
      alt={alt}
      fallbackLabel={fallbackLabel || alt}
      className={className}
      loading={loading}
      {...props}
    />
  );
}

/** @param {Parameters<typeof AssetImage>[0]} props */
export function CharacterImage({ game, slug, src, alt, fallbackLabel, loading = "lazy", ...props }) {
  return (
    <AssetImage
      src={src}
      alt={alt}
      fallbackLabel={fallbackLabel || alt || slug || game}
      loading={loading}
      {...props}
    />
  );
}

/** @param {Parameters<typeof AssetImage>[0]} props */
export function EquipmentImage({ game, slug, src, alt, loading = "lazy", ...props }) {
  return (
    <AssetImage
      src={src}
      alt={alt}
      fallbackLabel={alt || slug || game}
      loading={loading}
      {...props}
    />
  );
}
