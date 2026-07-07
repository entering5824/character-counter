export default function SectionTitle({ children, className = "" }) {
  return (
    <div className={["cc-section-heading mb-4", className].join(" ")}>
      <span>{children}</span>
    </div>
  );
}
