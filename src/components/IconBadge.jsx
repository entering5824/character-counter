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
      className="relative box-border rounded-full bg-zinc-950/60 p-1 ring-1 ring-white/10"
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt={alt}
        className="h-full w-full rounded-full object-cover"
        loading="lazy"
      />
      {badgeSrc ? (
        <img
          src={badgeSrc}
          alt={badgeAlt}
          title={badgeTitle}
          className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full border-2 border-violet-400 bg-zinc-950 object-contain shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
          loading="lazy"
        />
      ) : null}
    </div>
  );
}

