import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Art } from "./OverlayParts.jsx";
import { GI_INLAY_STOPS } from "./giInlay.js";
import { animateGiCounter } from "./giCounterMotion.js";
import { centerGiBadgeText, GI_BADGE_SCALE } from "./giBadgeGeometry.js";
import { GI_PORTRAIT_RATIO } from "./giPortraitGeometry.js";
import source from "./hydro-character-vector-v13.svg?raw";

const svg = source.slice(source.indexOf("<svg"), source.lastIndexOf("</svg>"));
const openingTagEnd = svg.indexOf(">");
const openingTag = svg.slice(0, openingTagEnd);
const attribute = name => openingTag.match(new RegExp(` ${name}="([^"]+)"`))[1];
const body = svg.slice(openingTagEnd + 1);
const originalCounter = body.match(/<text id="counter-value"[^>]*font-size="([^"]+)"[^>]*>([^<]*)<\/text>/);
const counterOutline = body.match(/<g id="counter"[^>]*>\s*<path d="([^"]+)"/)[1];
const counterMarkup = (x, y, strokeScale = 1) => `
  <g id="counter" data-gi-character-badge="" transform="translate(${x} ${y}) scale(${GI_BADGE_SCALE})">
    <path d="${counterOutline}" fill="#15243b" stroke="#d3b27b" stroke-width="${5 * strokeScale}" stroke-linejoin="round"/>
    <path d="${counterOutline}" transform="scale(.94)" fill="none" stroke="#e2c48d" stroke-width="${1.7 * strokeScale}" stroke-opacity=".5" stroke-linejoin="round"/>
    ${originalCounter[0]}
  </g>`;
const liveLimitedFrame = body.replace(/<g id="counter"[\s\S]*?<\/text><\/g>\s*$/, counterMarkup(835, 1155));

// Dark grooves beside narrow highlights make the existing bevel paths read as cut metal.
const champagnePaint = {
  "#fae9c8": "url(#portrait-champagne)",
  "#946c35": "#392b25",
  "#e1b977": "#c4a16d",
  "#fff1c8": "#f6dca8",
  "#c49a58": "#705039",
  "#a57c46": "#453027",
  "#fff6da": "#e5c796",
  "#fff2d4": "#f3d9ae",
  "#a47b48": "#50382a",
  "#d4ae79": "#bd9866",
  "#e0bb83": "#e2bd85",
  "#fff4d3": "#fff0ce",
  "#9d794b": "#493226",
  "#f8e4b9": "#d7b986",
  "#c79a55": "#c9a46f",
  "#fff6db": "#fff0ce",
  "#fff2ca": "#fff0c8",
  "#a77938": "#86603b",
  "#e9c98b": "#d9b77e",
  "#f8dfa6": "#f6d99e",
  "#fff8df": "#fff1d2",
};
const champagneGradient = `
  <linearGradient id="portrait-champagne" x2="1" y2="0" color-interpolation="linearRGB">
    <stop offset="0" stop-color="#58402e"/>
    <stop offset=".018" stop-color="#a78151"/>
    <stop offset=".035" stop-color="#ffe7b6"/>
    <stop offset=".057" stop-color="#c39a65"/>
    <stop offset=".081" stop-color="#785438"/>
    <stop offset=".26" stop-color="#c6a16e"/>
    <stop offset=".55" stop-color="#f4d7a4"/>
    <stop offset=".82" stop-color="#b88c58"/>
    <stop offset=".928" stop-color="#795438"/>
    <stop offset=".951" stop-color="#e1bd86"/>
    <stop offset=".974" stop-color="#fff0c9"/>
    <stop offset="1" stop-color="#94704a"/>
  </linearGradient>`;
const portraitBody = body.replace("<defs>", `<defs>${champagneGradient}`)
  .replace(/<g id="frame"[\s\S]*?(?=<g id="counter")/, (frame) =>
    frame.replace(/\b(fill|stroke)="(#[0-9a-f]{6})"/gi, (original, property, color) => {
      const paint = champagnePaint[color.toLowerCase()];
      return paint ? `${property}="${paint}"` : original;
    }));
const portraitFrameWithBadge = portraitBody.replace(/<g id="counter" transform="[^"]+"/,
  '<g id="counter" data-gi-character-badge="" transform="translate(850 1130) scale(1.65)"');
const portraitFrameWithoutBadge = portraitBody.replace(/<g id="counter"[\s\S]*?<\/text><\/g>\s*$/, "");
const counterTextWidth = 188;
const artworkBox = [130, 125, 740, 1015];
// Keep the artwork centered horizontally and fixed to the bottom of the opening.
const portraitArtScale = .9;
const [artX, artY, artWidth, artHeight] = artworkBox;
const portraitArtworkBox = [
  artX + artWidth * (1 - portraitArtScale) / 2,
  artY + artHeight * (1 - portraitArtScale),
  artWidth * portraitArtScale,
  artHeight * portraitArtScale,
];
const nativeWidth = Number(attribute("width"));
const nativeHeight = Number(attribute("height"));

// Select the original frame paths by paint order. Secondary cards keep their
// overlay counters, so the v13 badge is only rendered on limited characters.
const defs = body.match(/<defs>[\s\S]*?<\/defs>/)[0];
const backdrop = body.match(/<path\b[^>]*fill="url\(#bg\)"[^>]*\/>/)[0];
const artworkGroup = body.match(/<g id="artwork"[^>]*\/>/)[0];
const frameGroup = body.match(/<g id="frame"[^>]*>/)[0];
const metalGroup = body.match(/<g\b[^>]*id="metal-frame-v10"[^>]*>/)[0];
const metalPaths = body.split(metalGroup)[1].split("<g ")[0].match(/<path\b[^>]*\/>/g);
const crownPattern = /<g (transform="translate\(500 97\)[^"]*")>[\s\S]*?<\/g>/;
const crown = body.match(crownPattern)[0];
// Keep the source anchor and scale. Filled facets stay visible on small weapon cards.
const primogem = `<g $1 data-gi-celestial-mark="" aria-hidden="true">
  <path d="M0-50 17-17 50 0 17 17 0 50-17 17-50 0-17-17Z" fill="url(#gold)" stroke="#805627" stroke-width="2" stroke-linejoin="round"/>
  <path d="M0-44 15-15 44 0 15 15 0 44-15 15-44 0-15-15Z" fill="#fff5da"/>
  <path d="M0-40 14-14 40 0 14 14 0 40-14 14-40 0-14-14Z" fill="#98eaff"/>
  <path d="M-40 0-14-14 0-40 0 0Z" fill="#ffb9df"/>
  <path d="M0-40 14-14 40 0 0 0Z" fill="#dcd7ff"/>
  <path d="M-40 0-14-14 0 0Z" fill="#ffe2f3"/>
  <path d="M0-40 14-14 0 0Z" fill="#fff1fb"/>
  <path d="M-40 0 0 0-14 14Z" fill="#65b8ff"/>
  <path d="M40 0 14 14 0 40 0 0Z" fill="#3986e3"/>
  <path d="M40 0 14 14 0 0Z" fill="#69d9ff"/>
  <path d="M0-23 6-6 23 0 6 6 0 23-6 6-23 0-6-6Z" fill="#fff"/>
</g>`;
const weaponDefs = defs.replace(/(<linearGradient id="bg"[^>]*>)[\s\S]*?(<\/linearGradient>)/,
  (_, open, close) => open + GI_INLAY_STOPS.map(([offset, color]) =>
    `<stop offset="${offset}" stop-color="${color}"/>`).join("") + close);

function reducedFrame(paths, { paint = defs, rim = metalPaths[0], emblem = "" } = {}) {
  return paint + backdrop + artworkGroup + frameGroup
    + metalGroup + rim + paths.map(index => metalPaths[index]).join("") + "</g>" + emblem + "</g>";
}

const frames = {
  limited: body,
  weapon: reducedFrame([1, 2, 4, 10, 13], {
    paint: weaponDefs,
    rim: metalPaths[0].replace('fill="#fae9c8"', 'fill="#c6a473"'),
    emblem: crown,
  }),
  standard: reducedFrame([1, 13], {
    paint: weaponDefs,
    rim: metalPaths[0].replace('fill="#fae9c8"', 'fill="#b69b72"'),
    emblem: crown.replace("scale(1.82 1.92)", "scale(1.28 1.35)"),
  }),
};

export default function HydroCharacterCard({
  x = undefined, y = undefined, width = nativeWidth, height = nativeHeight,
  item = undefined, count = undefined, tier = "limited", owned = true, widePortrait = false,
}) {
  const prefix = `hydro-${useId()}-`;
  const withArtwork = Boolean(item);
  const liveCounter = tier === "limited" && count != null;
  const baseFrame = widePortrait
    ? liveCounter ? portraitFrameWithBadge : portraitFrameWithoutBadge
    : liveCounter ? liveLimitedFrame : frames[tier];
  const markup = useMemo(() => {
    let frame = baseFrame;
    if (withArtwork) {
      if (!widePortrait) frame = frame.replace(/stroke-width="([\d.]+)"/g, (_, value) => `stroke-width="${Number(value) / 5}"`);
      frame = frame.replace(crownPattern, primogem);
    }
    // Trace the existing outer metal contour; never modify the source geometry.
    if (tier === "limited" && (withArtwork || liveCounter)) {
      const contour = metalPaths[0].match(/d="([^"]+)"/)[1].split("Z")[0] + "Z";
      const accents = `<g class="gi-luck-trace" pointer-events="none" aria-hidden="true" fill="none">
        <path class="gi-luck-rim" d="${contour}" stroke-width="7.5"/>
        <path class="gi-luck-entry" d="${contour}" pathLength="100" stroke-width="18" stroke-linecap="round"/>
        <path class="gi-luck-orbit" d="${contour}" pathLength="100" stroke-width="12" stroke-linecap="round"/>
      </g>`;
      // Inherit both frame transforms and paint beneath the corner ornaments.
      frame = frame.replace(/(<g [^>]*id="metal-frame-v10"[^>]*>(?:\s*<path\b[^>]*\/>)+)/, "$1" + accents);
    }
    frame = frame.replaceAll(/\bid="([^"]+)"|url\(#([^)]+)\)/g,
      (_, id, fragment) => id ? `id="${prefix}${id}"` : `url(#${prefix}${fragment})`);
    return { __html: frame };
  }, [baseFrame, prefix, widePortrait, withArtwork, tier, liveCounter]);
  const counter = useRef(null);
  const previousCount = useRef(count);
  const [artwork, setArtwork] = useState(null);
  const attachSvg = useCallback(node => {
    counter.current = node?.getElementById(prefix + "counter-value");
    setArtwork(node?.getElementById(prefix + "artwork") ?? null);
  }, [prefix]);

  useLayoutEffect(() => {
    const before = previousCount.current;
    previousCount.current = count;
    const text = counter.current;
    if (!text) return;
    const live = count != null;
    const [, originalSize, originalValue] = originalCounter;
    text.textContent = live ? String(count) : originalValue;
    const size = live ? (widePortrait ? 156 : 160) : Number(originalSize);
    text.setAttribute("font-size", String(size));
    text.setAttribute("y", "40");
    const natural = text.getComputedTextLength();
    const textWidth = widePortrait ? 150 : counterTextWidth;
    if (live && natural > textWidth) {
      const fitted = size * textWidth / natural;
      text.setAttribute("font-size", String(fitted));
    }
    if (live) centerGiBadgeText(text, 0, 0);
    if (live && before != null && before !== count && !text.closest("[data-gi-broadcast]")) {
      const flash = animateGiCounter(text);
      return () => flash?.cancel();
    }
  }, [count, markup, widePortrait]);

  const art = item && <Art game="gi" item={item} catalogOnly={tier !== "weapon" && Boolean(item.image && !item.alternate)}
    className={tier === "standard" ? owned ? "obs-owned" : "obs-unowned" : undefined}
    box={widePortrait ? portraitArtworkBox : artworkBox}
    preserveAspectRatio={widePortrait ? "xMidYMax slice" : tier === "weapon" ? "xMidYMid meet" : "xMidYMin slice"}/>;
  return <>
    <svg key={`${tier}-${withArtwork}-${liveCounter}-${widePortrait}`} ref={attachSvg} x={x} y={y} width={widePortrait ? height * GI_PORTRAIT_RATIO : width} height={height} xmlns={attribute("xmlns")}
      viewBox={attribute("viewBox")} preserveAspectRatio="xMidYMid meet" data-hydro-character-card={tier}
      data-obs-card-strokes={withArtwork && !widePortrait ? "" : undefined}
      data-gi-source-portrait={widePortrait ? "" : undefined}
      overflow={liveCounter ? "visible" : undefined}
      dangerouslySetInnerHTML={markup}/>
    {artwork && art && createPortal(art, artwork)}
  </>;
}
