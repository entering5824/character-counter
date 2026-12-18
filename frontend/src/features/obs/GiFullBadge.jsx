import { Label } from "./OverlayParts.jsx";
import { bevelFramePath } from "./giFrameGeometry.js";

// Full-only insignia: explicit final dimensions, centered on its anchor.
export default function GiFullBadge({x,y,width,height,count,weapon=false,standard=false}) {
  const owned = count > 0;
  const frame = {x:-width/2,y:-height/2,width,height,cut:Math.min(12,height*.23)};
  const edge = owned ? (weapon ? "#d7e8f5" : "#f4d7a4") : "#8da5c0";
  return <g data-gi-full-badge={weapon?"weapon":standard?"standard":"limited"}
    data-gi-score={!weapon&&!standard?"":undefined} data-gi-weapon-score={weapon?"":undefined}
    data-gi-standard-badge={standard?"":undefined} transform={`translate(${x} ${y})`}>
    <path d={bevelFramePath(frame)} fill="#0a1629" stroke={edge} strokeWidth="2.5"/>
    <path d={bevelFramePath(frame,4)} fill="#172a47" stroke={edge} strokeOpacity=".55" strokeWidth="1"/>
    <Label x={0} y={0} centerInk counter fitFont size={height*.77} max={width-14}
      fill={owned?(weapon?"#edf7ff":"#fff2ce"):"#d4e0ef"}>{standard?`×${count}`:count}</Label>
  </g>;
}
