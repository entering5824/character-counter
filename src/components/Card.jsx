export default function Card({ className = "", children }) {
  return (
    <div
      className={[
        "rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-800/60 to-zinc-900/80 shadow-sm",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}

