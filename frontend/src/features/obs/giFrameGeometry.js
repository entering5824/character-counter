// All dimensions are in the overlay's viewBox units. Insets are geometric,
// not independent scales of the original paths.
export function archPath({cx, cy, radius, bottom}, inset = 0) {
  const r = radius - inset;
  const y = bottom - inset;
  return `M${cx-r} ${y}V${cy}A${r} ${r} 0 0 1 ${cx+r} ${cy}V${y}Z`;
}

export function archShoulder({cx, cy, radius}, side, inset) {
  const r = radius - inset;
  const delta = r * Math.SQRT1_2;
  return {x: cx + side * delta, y: cy - delta, angle: side * 45};
}

// Parallel 45-degree cuts: the inner diagonal is offset by the same
// perpendicular distance as the horizontal and vertical edges.
export function bevelFramePath({x, y, width, height, cut}, inset = 0) {
  const l = x + inset, r = x + width - inset;
  const t = y + inset, b = y + height - inset;
  const c = cut - (2 - Math.SQRT2) * inset;
  return `M${l+c} ${t}H${r-c}L${r} ${t+c}V${b-c}L${r-c} ${b}H${l+c}L${l} ${b-c}V${t+c}Z`;
}

// Corner positions are derived from the actual rectangle, not a scaled copy.
export function mirroredCorners({x, y, width, height}) {
  return [0,1].flatMap(col => [0,1].map(row => ({
    x: x + col * width, y: y + row * height,
    sx: col ? -1 : 1, sy: row ? -1 : 1,
  })));
}
