import ResultArt from "../../shared/ResultArt.jsx";
import { memo } from "react";
import { Art, ArtWindow, Label, Star } from "../../shared/OverlayParts.jsx";

const gold = "#dec79d";
const paint = (id, name) => 'url(#' + id + '-' + name + ')';
const colors = {
  sky: ["#191933", "#27234a", "#304d70"],
  blue: ["#131a31", "#1c2e47", "#274d61"],
  red: ["#21192d", "#382335", "#62323c"],
  pearl: ["#fffef5", "#cdeaf7", "#93d3e5"],
  ivory: ["#fff9ed", "#f2e4cc", "#dcbf8e"],
  silver: ["#ffffff", "#e5edf7", "#a8c0d8"],
};
const panel = "M32 59H436L454 41H642L681 80V324L632 373H32L9 350V82Z";
const badge = "M1 99V25L26 1H138V76L114 99Z";
const ticks = Array.from({length: 72}, (_, i) => i);

function Dial() {
  return <g fill="none" stroke={gold}>
    <circle r="197" strokeWidth="2"/>
    <circle r="181" fill="#161b34" fillOpacity=".6" strokeWidth="2"/>
    <circle r="175" stroke="#9a86aa"/>
    <circle r="168" strokeDasharray="4 3"/>
    <circle r="136" strokeWidth="2"/>
    <circle r="112" strokeOpacity=".65"/>
    <circle r="106" strokeOpacity=".65"/>
    {ticks.map(i => <path key={i} transform={`rotate(${i*5})`} opacity=".68"
      d={i%6===0?"M0-167V-106":i%3===0?"M0-151V-136":"M0-142V-137"}/>)}
    {[0,90,180,270].map(a => <g key={a} transform={`rotate(${a})`}>
      <path d="M0-182V0M-12-183Q-2-184 0-202Q2-184 12-183Q2-181 0-166Q-2-181-12-183Z" fill="#18172e" strokeWidth="1.7"/>
      <circle cy="-136" r="13"/>
      <path d="M0-144L8-136L0-128L-8-136Z" fill={gold}/>
      <circle cx="98" cy="-98" r="10"/>
      <circle cx="163" cy="-109" r="4" fill={gold}/>
      <polyline points="42,-97 81,-121 109,-115 117,-85 145,-66 139,-36 115,-41" strokeOpacity=".72"/>
      {[[42,-97],[81,-121],[109,-115],[117,-85],[145,-66],[139,-36],[115,-41]].map(([x,y]) =>
        <circle key={x} cx={x} cy={y} r="2" fill={gold}/>)}
    </g>)}
  </g>;
}

export const HsrColumnDefs = memo(HsrColumnDefsView);

function HsrColumnDefsView({id}) {
  return <defs>
    {Object.entries(colors).map(([name, stops]) =>
      <linearGradient key={name} id={id+"-"+name} x2="0" y2="1">
        {stops.map((color,i) => <stop key={i} offset={i/2} stopColor={color}/>)}
      </linearGradient>)}
    <radialGradient id={id+"-nebula"}>
      <stop stopColor="#647aea" stopOpacity=".45"/><stop offset="1" stopColor="#7669e4" stopOpacity="0"/>
    </radialGradient>
    <g id={id+"-dial"}><Dial/></g>
    <g id={id+"-stars"}>
      <ellipse cx="422" cy="194" rx="235" ry="130" fill={paint(id,"nebula")} transform="rotate(-30 422 194)"/>
      {ticks.map(i => <circle key={i} cx={35+(i*173)%614} cy={76+(i*i*71)%278}
        r={i%11===0?1.6:.85} fill="#c1dcff" opacity={.2+i%6*.1}/>)}
      <path d="M350 140L395 116L416 82M395 116L427 137L469 122" stroke="#95caff" opacity=".65" fill="none"/>
      {[[395,116],[416,82],[427,137],[469,122],[370,265],[410,312]].map(([x,y]) =>
        <Star key={x} x={x} y={y} size={5} fill="#abcfff"/>)}
    </g>
    <g id={id+"-badge"}>
      <path d={badge} fill={paint(id,"blue")} stroke={gold} strokeWidth="1.7"/>
      <path d="M7 85V28L29 7H121M131 16V73L111 93H17" fill="none" stroke={gold} opacity=".7"/>
      <g transform="translate(69 50)" stroke={gold} opacity=".28">
        {ticks.slice(0,32).map(i => <path key={i} transform={`rotate(${i*11.25})`} d={i%4?"M32 0H40":"M32 0H53L48 4M53 0L48-4"}/>)}
      </g>
      <Star x={9} y={90} size={5}/><Star x={130} y={10} size={5}/>
    </g>
  </defs>;
}

function Count({id,x,y,value,equipment=false}) {
  return <g className="compact-badge" transform={`translate(${x} ${y})`}><g data-badge-size="">
    <use href={"#"+id+"-badge"}/>
    <Label counter center x={70} y={75} size={74} max={114} fitFont
      fill={paint(id,equipment?"silver":"ivory")}>{value}</Label>
  </g></g>;
}

function LightCone({id,gear,copies}) {
  return <ResultArt count={copies} data-equipment={gear.id}>
    <g transform="translate(552 203) rotate(7)" stroke={gold} fill="none">
      <path d="M-98-119L-76-141H77L99-119V119L77 141H-76L-98 119Z" fill="#14172e" fillOpacity=".55" strokeWidth="1.6"/>
      <rect x="-92" y="-135" width="184" height="270"/>
      <ellipse rx="101" ry="119" opacity=".55"/><ellipse rx="96" ry="111" opacity=".55"/>
      <path d="M-92-135L92 135M92-135L-92 135M-92-110L0-135L92-110M-92 110L0 135L92 110" opacity=".6"/>
      <Star x={0} y={-135} size={7}/>
    </g>
    <g transform={gear.image ? "translate(550 203) rotate(20)" : "translate(550 203) rotate(10)"}>
      <rect x="-66" y="-95" width="132" height="190" rx="6" fill="#1a2131" stroke={gold} strokeWidth="2"/>
      <ArtWindow bounds={[-61,-90,122,180]} radius={3}>
        <Art game="hsr" item={gear} equipment box={[-61,-90,122,180]} fit="xMidYMid slice"/>
      </ArtWindow>
      <rect x="-61" y="-90" width="122" height="180" fill="none" stroke="#fff2cd"/>
    </g>
    <Count id={id} x={525} y={263} value={copies} equipment/>
  </ResultArt>;
}

export const HsrColumnPair = memo(HsrColumnPairView);

function HsrColumnPairView({tightGear=false,weaponOnly=false,id,item,gear,count,copies}) {
  // Catalog portraits are cutouts. Keep opaque bundled art inside the inner dial.
  const catalog = Boolean(item.image);
  const portrait = catalog ? [24,26,358,358] : [69,71,268,268];
  return <g transform="scale(.36)">
    {gear && <>
      <path data-awakened-face="" d={panel} fill={paint(id,"sky")} stroke={gold} strokeWidth="2"/>
      <path data-awakened-edge="" d="M17 365V67H673V365Z" stroke={gold} fill="none" opacity=".7"/>
      <use href={"#"+id+"-stars"}/>
      <g stroke="#86eaff" fill="none" strokeWidth="5">
        <path data-awakened-seam="" pathLength="100" d="M307 52H420L440 32H648L689 73V175M404 360H507M404 348H492"/>
        <path d="M296 65H416L436 45H512" strokeWidth="2"/>
        <circle cx="440" cy="32" r="10" fill="#14284c"/>
        <path d="M377 52L354 39L360 52L354 65Z" fill="#fff0ba" stroke="none"/>
      </g>
    </>}
    {!weaponOnly&&<use href={"#"+id+"-dial"} x="203" y="205"/>}
    {!weaponOnly&&<ResultArt count={count} className="obs-limited">
      <ArtWindow bounds={portrait} radius={portrait[2]/2}>
        <Art game="hsr" item={item} catalogOnly={catalog}
          box={[69,71,268,292]} fallbackBox={portrait} fit="xMidYMin slice"/>
      </ArtWindow>
      <Count id={id} x={259} y={293} value={count}/>
    </ResultArt>}
    {gear && <g transform={tightGear?"translate(-23 0)":undefined}><LightCone {...{id,gear,copies}}/></g>}
  </g>;
}
