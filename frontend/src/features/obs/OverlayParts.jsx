import { useId, useState } from "react";
import illustrations from "./illustrations.json";

const artwork = new Set(illustrations);

// Coordinates and text metrics are in source pixels. A single outer viewBox
// scales artwork, borders and type together when the OBS source is resized.
export function Label({ x, y, size, width = undefined, max = undefined, fill = undefined, center = undefined, children, weight = 700, font = undefined, counter = undefined, ...attrs }) {
  const text = String(children);
  const limit = max && Math.min(max, text.length * size * .57);
  return <text x={x} y={y} fontSize={size} fontFamily={font} fontWeight={weight}
    fill={fill} textAnchor={center ? "middle" : "start"} textLength={width || limit}
    lengthAdjust="spacingAndGlyphs" {...attrs}>
    {counter ? <tspan className="live-value" key={text}>{text}</tspan> : text}
  </text>;
}

export function Star({ x, y, size = 8, fill = "#c2ab84" }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 10})`}
    d="M0-10Q2-2 10 0Q2 2 0 10Q-2 2-10 0Q-2-2 0-10" fill={fill}/>;
}

export function Frame({ x = 0, y = 0, w, h, cut = 8, color, bg = "none", stroke = 2, notch = false }) {
  const edge = notch ? 7 : 0;
  return <path transform={`translate(${x} ${y})`} stroke={color} fill={bg} strokeWidth={stroke}
    d={`M${cut} 0H${w-cut}L${w} ${cut}V${h/2-edge}l${-edge} ${edge} ${edge} ${edge}V${h-cut}L${w-cut} ${h}H${cut}L0 ${h-cut}V${h/2+edge}l${edge} ${-edge} ${-edge} ${-edge}V${cut}Z`}/>;
}

export function Art({ game, item, dense = undefined, catalogOnly = false, box, fallbackBox = box, fit = "xMidYMid meet", ...attrs }) {
  const [failed, setFailed] = useState([]);
  const key = game + "/" + item.slug;
  const variant = dense && artwork.has(key + "-dense") ? key + "-dense" : key;
  const themed = artwork.has(variant) && "/obs-art/" + variant + ".png";
  const sources = catalogOnly ? [item.image] : [themed, item.image, item.alternate];
  const url = sources.find(src => src && !failed.includes(src));
  const [x, y, width, height] = url === themed ? box : fallbackBox;
  const name = item.name || item.label || item.slug;
  if (!url) return <Label x={x+width/2} y={y+height*.58} size={Math.min(height,width)*.38}
    fill="#b49a77" center>{name.slice(0,2).toUpperCase()}</Label>;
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

export function Gradients() {
  return <defs>
    {[
      ["sea","#172334","#1d2a3a","#30495c"],
      ["night","#101823","#202a35","#34424f"],
      ["nightSmall","#0e1621","#1d2530","#30414f"],
      ["warp","#1d2530","#25303c","#2b3845"],
      ["warpRight","#28313e","#2e3c49","#354350"],
      ["warp0","#1a222d","#1e2631","#222a37"],
      ["warp1","#1e2631","#212936","#26303b"],
      ["warp2","#242c39","#27313d","#2b3946"],
      ["warp3","#293744","#2c3a47","#30414e"],
      ["hydro","#19253a","#1f304b","#38638b"],
      ["pyro","#232732","#2c292e","#633b34"],
      ["plate","#232a33","#1f2730","#202934"],
      ["gold","#8d7246","#e4cb92","#b7a16d"],
      ["silver","#575858","#c8caca","#95969a"],
      ["fade","#10111a00","#181b2420","#10111ae0"],
    ].map(([id,a,b,c])=><linearGradient id={id} key={id} x2={["sea","fade"].includes(id)?0:1} y2={["sea","fade"].includes(id)?1:.22}>
      <stop stopColor={a}/><stop offset=".55" stopColor={b}/><stop offset="1" stopColor={c}/>
    </linearGradient>)}
  </defs>;
}
