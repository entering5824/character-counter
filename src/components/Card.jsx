import { Card as AstryxCard } from "@astryxdesign/core/Card";

const VARIANTS = {
  standard: "border-white/[0.06] bg-white/[0.025] hover:border-white/[0.16]",
  limited: "border-[color-mix(in_srgb,var(--cc-game-accent)_16%,transparent)] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--cc-game-accent)_7%,transparent),rgba(255,255,255,.022))] hover:border-[color-mix(in_srgb,var(--cc-game-accent)_34%,transparent)] hover:shadow-[var(--cc-glow-game)]",
};

export default function Card({ className = "", children, variant = "standard", ...props }) {
  return (
    <AstryxCard padding={0} className={`cc-character-card border ${VARIANTS[variant] ?? VARIANTS.standard} ${className}`} {...props}>
      {children}
    </AstryxCard>
  );
}
