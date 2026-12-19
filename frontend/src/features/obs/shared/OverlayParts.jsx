import { useId, useState, useRef, useLayoutEffect } from "react";
import illustrations from "../assets/illustrations.json";
import { animateGiCounter } from "./giCounterMotion.js";
import { centerGiBadgeText } from "./giBadgeGeometry.js";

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
    if (!counter || old === text || !node.current?.closest('[data-connection-state="live"]')) return;
    if (node.current.closest('[data-game="gi"]')) {
      const flash = animateGiCounter(node.current);
      return () => flash?.cancel();
    }
    if (document.documentElement.dataset.obsAnimate !== "1" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const light = node.current.closest('[data-light="true"]');
    const numeric = s => parseFloat(s.replace("×","")) || 0;
    const direction = numeric(text) < numeric(old) ? -1 : 1;
    const stat = node.current.dataset.stat;
    const accent = {win:"#ffda74",lose:"#ed9790",rate:"#bce9ef"}[stat];
    const base = node.current.closest('[data-game="zzz"]') ? {win:"#603100",lose:"#ff9885",rate:"#13454b"}[stat] : accent;
    const flash = base && direction > 0 && !light ? node.current.animate(
      [{fill:base},{fill:getComputedStyle(node.current).fill}], {duration:520}) : null;
    const roll = node.current.animate(light ? [{ opacity: .5 }, { opacity: 1 }] : [
      { transform: `translateY(${direction*.33}em)`, opacity: .25 },
      { transform: `translateY(${direction*-.04}em)`, opacity: 1, offset: .68 },
      { transform: "translateY(0)", opacity: 1 },
    ], { duration: light ? 180 : 300, easing: "ease-out" });
    return () => { roll.cancel(); flash?.cancel(); };
  }, [text, counter]);
  // Measure the actual glyphs, not an estimated character width. Never stretch
  // short values; only fit text that would overflow its allocated space.
  const limit = width ?? max;
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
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
    {counter ? <tspan className="live-value" key={text}>{text}</tspan> : text}
  </text>;
}

export function Star({ x, y, size = 8, fill = "#c2ab84" }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 10})`}
    d="M0-10Q2-2 10 0Q2 2 0 10Q-2 2-10 0Q-2-2 0-10" fill={fill}/>;
}


export function Art({ game, item, catalogOnly = false, box, fallbackBox = box, fit = "xMidYMid meet", fallbackFill = "#b49a77", ...attrs }) {
  const [failed, setFailed] = useState([]);
  const key = game + "/" + item.slug;
  const themed = artwork.has(key) && "/obs-art/" + key + ".png";
  const sources = catalogOnly ? [item.image] : [themed, item.image, item.alternate];
  const url = sources.find(src => src && !failed.includes(src));
  const [x, y, width, height] = url === themed ? box : fallbackBox;
  const name = String(item.name || item.label || item.slug || item.id || "?");
  if (!url) return <Label x={x+width/2} y={y+height*.58} size={Math.min(height,width)*.38}
    fill={fallbackFill} center>{name.slice(0,2).toUpperCase()}</Label>;
  return <image key={url} href={url} x={x} y={y} width={width} height={height} aria-label={name}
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
