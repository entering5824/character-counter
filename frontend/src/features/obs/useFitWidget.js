import { useLayoutEffect, useState } from "react";

export function useFitWidget() {
  const [widget, setWidget] = useState(null);
  useLayoutEffect(() => {
    if (!widget?.parentElement) return;
    const page = widget.parentElement;
    let appliedScale = 1;
    widget.style.setProperty("--obs-fit-scale", "1");
    const updateScale = () => {
      const pageStyle = getComputedStyle(page);
      const horizontalPadding = (parseFloat(pageStyle.paddingLeft) || 0) + (parseFloat(pageStyle.paddingRight) || 0);
      const verticalPadding = (parseFloat(pageStyle.paddingTop) || 0) + (parseFloat(pageStyle.paddingBottom) || 0);
      const availableWidth = Math.max(0, page.clientWidth - horizontalPadding);
      const availableHeight = Math.max(0, page.clientHeight - verticalPadding);
      if (!availableWidth || !availableHeight) return;
      // DOMRect includes CSS zoom; undo only our own transform.
      const bounds = widget.getBoundingClientRect();
      const scale = Math.min(
        1,
        availableWidth / Math.max(1, bounds.width / appliedScale),
        availableHeight / Math.max(1, bounds.height / appliedScale),
      );
      if (Math.abs(scale - appliedScale) < 0.0001) return;
      appliedScale = scale;
      widget.style.setProperty("--obs-fit-scale", String(scale));
    };

    // Resize notifications may arrive in bursts; measure at most once per frame.
    let frame = null;
    const scheduleScale = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        updateScale();
      });
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(scheduleScale) : null;
    observer?.observe(page);
    observer?.observe(widget);
    window.addEventListener("resize", scheduleScale);
    updateScale();
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", scheduleScale);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [widget]);
  return setWidget;
}

