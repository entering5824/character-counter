import { Label, Star } from "./OverlayParts.jsx";
import { bevelFramePath } from "./giFrameGeometry.js";
import { GI_INLAY_COLORS } from "./giInlay.js";
import { GI_BADGE_SCALE } from "./giBadgeGeometry.js";

export default function GiStandardBadge({x,y,width,height,count}) {
  const frame = {x:0, y:0, width, height, cut:height*.21};
  const owned = count > 0;
  const edge = owned ? "#ad936d" : "#687f9d";
  return <g className="compact-badge" data-gi-standard-badge=""
    transform={`translate(${x} ${y}) scale(${GI_BADGE_SCALE})`}>
    <path d={bevelFramePath(frame)} fill={GI_INLAY_COLORS.face} stroke={edge} strokeWidth="1.15"/>
    <path d={bevelFramePath(frame,1.8)} fill="none" stroke={edge} strokeOpacity=".45" strokeWidth=".55"/>
    <g data-gi-celestial-mark={owned ? "" : undefined} aria-hidden="true">
      <Star x={width/2} y={0} size={height*.13} fill={edge}/>
    </g>
    <Label centerInk counter fitFont x={width/2} y={height/2} size={height*.72} max={width-10}
      fill={owned ? "#efe1bc" : "#b9c8dc"}>{'×'+count}</Label>
  </g>;
}
