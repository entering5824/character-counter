export const GI_BADGE_SCALE = 1.5;

let textContext;

/** @param {SVGTextElement} node @param {number} x @param {number} y */
export function centerGiBadgeText(node, x, y) {
  const style = getComputedStyle(node);
  textContext ??= document.createElement("canvas").getContext("2d");
  let offsetX = 0;
  let offsetY = parseFloat(style.fontSize) * .34;
  if (textContext) {
    textContext.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    textContext.textAlign = "center";
    textContext.textBaseline = "alphabetic";
    const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
      actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = textContext.measureText(node.textContent ?? "");
    if (Number.isFinite(left) && Number.isFinite(right)) offsetX = (left - right) / 2;
    if (Number.isFinite(ascent) && Number.isFinite(descent)) offsetY = (ascent - descent) / 2;
  }
  // SVG's middle anchor uses advance width. Center the painted digits instead.
  node.setAttribute("x", String(x + offsetX));
  node.setAttribute("y", String(y + offsetY));
}
