import { Card as AstryxCard } from "@astryxdesign/core/Card";

export default function Card({ className = "", children, variant = "standard", character = false, ...props }) {
  const cardClassName = character ? `cc-character-card cc-character-card--${variant}` : "cc-card";
  return (
    <AstryxCard padding={0} className={`${cardClassName} ${className}`} {...props}>
      {children}
    </AstryxCard>
  );
}
