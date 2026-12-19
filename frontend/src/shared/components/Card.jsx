import { Card as AstryxCard } from "@astryxdesign/core/Card";

export default function Card({ className = "", children, ...props }) {
  return (
    <AstryxCard padding={0} className={`cc-card ${className}`} {...props}>
      {children}
    </AstryxCard>
  );
}
