export const OBS_LAYOUT_MODES = new Set(["wide", "compact", "sidebar", "mini"]);

export function resolveObsLayoutMode(width, height) {
  if (width <= 300) return "mini";
  if (width < 420) return "sidebar";
  if (width < 850 || width / Math.max(height, 1) < 16 / 9) return "compact";
  return "wide";
}

export function calculateObsFitScale(viewportWidth, viewportHeight, contentWidth, contentHeight, requestedScale = 1) {
  const width = Math.max(1, Number(viewportWidth) || 1);
  const height = Math.max(1, Number(viewportHeight) || 1);
  const naturalWidth = Math.max(1, Number(contentWidth) || 1);
  const naturalHeight = Math.max(1, Number(contentHeight) || 1);
  const scale = Math.max(0.01, Number(requestedScale) || 1);

  return Math.min(1, width / (naturalWidth * scale), height / (naturalHeight * scale));
}
