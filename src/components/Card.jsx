export default function Card({ className = "", children }) {
  return (
    <div
      className={[
        "rounded-2xl border border-zinc-800/90 bg-zinc-900/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_12px_34px_rgba(0,0,0,0.18)]",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

