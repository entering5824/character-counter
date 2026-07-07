import CachedImage from "./CachedImage.jsx";

export default function IconBadge({
  src,
  alt = "",
  size = 64,
  badgeSrc = null,
  badgeAlt = "",
  badgeTitle = "",
}) {
  return (
    <div
      className="relative box-border rounded-full border border-white/[0.09] bg-white/[0.035] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_16px_38px_rgba(0,0,0,.28)]"
      style={{ width: size, height: size }}
    >
      <CachedImage
        src={src}
        alt={alt}
        className="h-full w-full rounded-full object-cover"
        loading="lazy"
      />
      {badgeSrc ? (
        <CachedImage
          src={badgeSrc}
          alt={badgeAlt}
          title={badgeTitle}
          className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full border border-white/10 bg-[var(--cc-bg-elevated)] object-contain p-0.5 shadow-lg"
          loading="lazy"
        />
      ) : null}
    </div>
  );
}
