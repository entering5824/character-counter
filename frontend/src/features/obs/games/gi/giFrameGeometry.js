// All dimensions are in the overlay's viewBox units. Insets are geometric,
// not independent scales of the original paths.
// Parallel 45-degree cuts: the inner diagonal is offset by the same
// perpendicular distance as the horizontal and vertical edges.
export function bevelFramePath({x, y, width, height, cut}, inset = 0) {
  const l = x + inset, r = x + width - inset;
  const t = y + inset, b = y + height - inset;
  const c = cut - (2 - Math.SQRT2) * inset;
  return `M${l+c} ${t}H${r-c}L${r} ${t+c}V${b-c}L${r-c} ${b}H${l+c}L${l} ${b-c}V${t+c}Z`;
}
