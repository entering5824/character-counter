import CachedImage from "./CachedImage.jsx";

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
