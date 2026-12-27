import { useLayoutEffect, useRef } from "react";

export default function ResultArt({ count, children, ...props }) {
  const ref = useRef(null);
  const previous = useRef(count);
  useLayoutEffect(() => {
    const increased = Number(count) > Number(previous.current);
    previous.current = count;
    const node = ref.current;
    if (!increased || node?.closest('[data-connection-state="recovering"]') || !node?.closest('[data-obs-animate="1"]') ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = node.animate([
      { scale: "1", filter: "brightness(1)" },
      { scale: "1.045", filter: "brightness(1.45)", offset: .3 },
      { scale: "1", filter: "brightness(1)" },
    ], { duration: 500, easing: "ease-out" });
    return () => animation.cancel();
  }, [count]);
  return <g {...props} ref={ref} data-result-empty={Number(count) === 0}
    style={{ transformBox: "fill-box", transformOrigin: "center" }}>{children}</g>;
}
