import { useId, useState, useRef, useLayoutEffect } from "react";
import illustrations from "../assets/illustrations.json";
import { animateCounter } from "./giCounterMotion.js";
import { centerGiBadgeText } from "./giBadgeGeometry.js";

const equipmentIcons = {
  gi: "M-12 12L17-23L29-29L24-14L-10 15M-23 3L-3 23M-14 14L-25 25",
  ww: "M-32 0H-18L-10-16L0 22L12-25L20 0H32M-21-15L0-32L21-15",
  hsr: "M-21-29H21V29H-21ZM-13 0L0-17L13 0L0 17Z",
  zzz: "M-27 0A27 27 0 1 0 27 0A27 27 0 1 0-27 0ZM-10 0A10 10 0 1 0 10 0A10 10 0 1 0-10 0ZM-25-9H-7M7 9H25",
};

const artwork = new Set(illustrations);

// Coordinates and text metrics are in source pixels. A single outer viewBox
// scales artwork, borders and type together when the OBS source is resized.
export function Label({ x, y, size, width = undefined, max = undefined, fitFont = false, fill = undefined, center = undefined, centerInk = false, children, weight = 700, font = undefined, counter = undefined, "data-obs-role": obsRole = undefined, ...attrs }) {
  const text = String(children);
  const node = useRef(null);
  const previous = useRef(text);
  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = text;
    if (!counter || old === text || !node.current) return;
    const numeric = s => parseFloat(s.replace("×","")) || 0;
    const pulse = animateCounter(node.current, numeric(text) < numeric(old));
    return () => pulse?.cancel();
  }, [text, counter]);
  // Measure the actual glyphs, not an estimated character width. Never stretch
  // short values; only fit text that would overflow its allocated space.
  const limit = width ?? max;
  useLayoutEffect(() => {
    const el = node.current;
    if (!el || (!limit && !centerInk)) return;
    let active = true;
    const fit = () => {
      if (!active || !el.isConnected) return;
      el.removeAttribute("textLength");
      if (fitFont) el.setAttribute("font-size", String(size));
      if (limit > 0) {
        const natural = el.getComputedTextLength();
        if (Number.isFinite(natural) && natural > limit) {
          if (fitFont) el.setAttribute("font-size", String(size * limit / natural));
          else el.setAttribute("textLength", String(limit));
        }
      }
      if (centerInk) centerGiBadgeText(el, x, y);
    };
    fit();
    const fonts = document.fonts;
    fonts?.addEventListener("loadingdone", fit);
    if (fonts?.status === "loading") fonts.ready.then(fit);
    return () => {
      active = false;
      fonts?.removeEventListener("loadingdone", fit);
    };
  }, [text, limit, size, fitFont, font, weight, counter, obsRole, centerInk, x, y]);
  return <text ref={node} x={x} y={y} fontSize={size} fontFamily={font} fontWeight={weight}
    fill={fill} textAnchor={center || centerInk ? "middle" : "start"} data-obs-type={counter ? "number" : "label"} data-obs-role={obsRole}
    lengthAdjust={fitFont ? undefined : "spacingAndGlyphs"} {...attrs}>
    {counter ? <tspan className="live-value">{text}</tspan> : text}
  </text>;
}

export function Star({ x, y, size = 8, fill = "#c2ab84" }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 10})`}
    d="M0-10Q2-2 10 0Q2 2 0 10Q-2 2-10 0Q-2-2 0-10" fill={fill}/>;
}


export function Art({ game, item, equipment = false, catalogOnly = false, box, fallbackBox = box, fit = "xMidYMid meet", fallbackFill = "#b49a77", ...attrs }) {
  const [failed, setFailed] = useState([]);
  const key = game + "/" + item.slug;
  const themed = !item.catalogOnly && artwork.has(key) && "/obs-art/" + key + ".png";
  const sources = equipment || catalogOnly || item.catalogOnly
    ? [item.image, item.alternate, themed]
    : [themed, item.image, item.alternate];
  const url = sources.find(src => src && !failed.includes(src));
  const [x, y, width, height] = url === themed ? box : fallbackBox;
  const name = String(item.name || item.label || item.slug || item.id || "?");
  if (!url && equipment) {
    const scale = Math.min(width,height) / 100;
    return <g data-missing-equipment="" role="img" aria-label={name} transform={`translate(${x+width/2} ${y+height*.44}) scale(${scale})`}>
      <title>{name}</title>
      <path d={equipmentIcons[game]} fill="none" stroke="#f4e4bf" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" style={{vectorEffect:"none"}}/>
    </g>;
  }
  if (!url) return <Label x={x+width/2} y={y+height*.58} size={Math.min(height,width)*.38}
    fill={fallbackFill} center>{name.slice(0,2).toUpperCase()}</Label>;
  return <image key={url} href={url} x={x} y={y} width={width} height={height} role="img" aria-label={name}
    preserveAspectRatio={url === themed ? "none" : fit}
    onError={() => setFailed(list => [...list,url])} {...attrs}/>;
}

// Keep the source aspect ratio when zooming within a fixed card window.
export function ArtWindow({bounds, radius=0, outline = undefined, children}) {
  const id=useId();
  const [x,y,width,height]=bounds;
  return <>
    <defs><clipPath id={id}>{outline?<path d={outline}/>:<rect {...{x,y,width,height}} rx={radius}/>}</clipPath></defs>
    <g clipPath={`url(#${id})`}>{children}</g>
  </>;
}
