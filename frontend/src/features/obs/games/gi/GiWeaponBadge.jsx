import { Label } from "../../shared/OverlayParts.jsx";
import { GI_INLAY_COLORS } from "./giInlay.js";
import { GI_BADGE_SCALE } from "../../shared/giBadgeGeometry.js";

// The four tips echo the character badge while retaining a lighter rim.
const outline = "M0-18 4-14H8L14-8V-4L18 0 14 4V8L8 14H4L0 18-4 14H-8L-14 8V4L-18 0-14-4V-8L-8-14H-4Z";

export default function GiWeaponBadge({x,y,count}) {
  return <g className="compact-badge" data-gi-weapon-badge=""
    transform={`translate(${x+4} ${y-5}) scale(${GI_BADGE_SCALE})`}><g data-badge-size="">
    <path d={outline} fill={GI_INLAY_COLORS.face} stroke="#c6a473" strokeWidth="2.2" strokeLinejoin="round"/>
    <path d={outline} transform="scale(.92)" fill="none" stroke="#b69970" strokeOpacity=".85" strokeWidth="1.1" strokeLinejoin="round"/>
    <Label centerInk counter fitFont x={0} y={0} size={22} max={22} data-obs-role="weapon-count" fill="#e4dbc6">{count}</Label>
  </g></g>;
}
