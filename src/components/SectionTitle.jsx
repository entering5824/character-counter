export default function SectionTitle({ children, className = "" }) {
  return (
    <div
      className={[
        "mb-3 text-xs font-black uppercase tracking-[0.16em] text-white/50",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

