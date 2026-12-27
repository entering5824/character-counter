import { useEffect, useRef } from "react";
import "./ShinyText.css";

export default function ShinyText({
  text,
  disabled = false,
  speed = 4,
  className = "",
  color = "#fb7b7b",
  shineColor = "#fe4343",
  spread = 120,
  yoyo = true,
  pauseOnHover = false,
  direction = "left",
  delay = 1,
}) {
  const label = useRef(null);
  const animation = useRef(null);
  useEffect(() => {
    const element = label.current;
    if (disabled || !element?.animate || speed <= 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const duration = speed + Math.max(0, delay);
    const [start, end] = direction === "left" ? ["150% center", "-50% center"] : ["-50% center", "150% center"];
    const frames = [
      { backgroundPosition: start, offset: 0 },
      { backgroundPosition: end, offset: speed / duration },
    ];
    if (yoyo) frames.push(
      { backgroundPosition: end, offset: 1 },
      { backgroundPosition: start, offset: 1 + speed / duration },
    );
    frames.push({ backgroundPosition: yoyo ? start : end, offset: yoyo ? 2 : 1 });
    if (yoyo) frames.forEach(frame => { frame.offset /= 2; });
    function update() {
      animation.current?.cancel();
      animation.current = reduce.matches ? null : element.animate(frames, {
        duration: duration * (yoyo ? 2000 : 1000), iterations: Infinity,
      });
    }
    update();
    reduce.addEventListener("change", update);
    return () => {
      reduce.removeEventListener("change", update);
      animation.current?.cancel();
      animation.current = null;
    };
  }, [disabled, speed, delay, direction, yoyo]);
  if (disabled) return <span className={`shiny-text ${className}`} style={{ color }}>{text}</span>;

  const gradientStyle = {
    backgroundImage: `linear-gradient(${spread}deg, ${color} 0%, ${color} 35%, ${shineColor} 50%, ${color} 65%, ${color} 100%)`,
    backgroundSize: "200% auto",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    WebkitTextFillColor: "transparent",
  };

  return (
    <span
      ref={label}
      className={`shiny-text ${className}`}
      style={{ ...gradientStyle, color }}
      onMouseEnter={() => { if (pauseOnHover) animation.current?.pause(); }}
      onMouseLeave={() => { if (pauseOnHover) animation.current?.play(); }}
    >
      {text}
    </span>
  );
}
