export const OBS_LAYOUT_MODES = new Set(["wide", "compact", "sidebar", "mini"]);

export function resolveObsLayoutMode(width, height) {
  if (width <= 300) return "mini";
  if (width < 420) return "sidebar";
  if (width < 850 || width / Math.max(height, 1) < 16 / 9) return "compact";
  return "wide";
}
