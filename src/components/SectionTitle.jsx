export default function SectionTitle({ children, className = "" }) {
  return (
    <div
      className={[
        "mb-3 text-xs font-extrabold uppercase tracking-[0.12em] text-white/55",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

