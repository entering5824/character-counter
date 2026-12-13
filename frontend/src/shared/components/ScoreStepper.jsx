import Counter from "./Counter.jsx";
import "./ScoreStepper.css";

export default function ScoreStepper({
  value,
  onChange,
  canEditValue,
  ariaLabel = "Score",
  feedbackSound = false,
  size = "compact",
  className = "",
}) {
  return (
    <Counter
      className={`cc-score-stepper cc-score-stepper--score ${Number(value ?? 0) === 0 ? "is-zero" : ""} ${className}`.trim()}
      size={size}
      value={value}
      onChange={onChange}
      canEditValue={canEditValue}
      ariaLabel={ariaLabel}
      feedbackSound={feedbackSound}
    />
  );
}
