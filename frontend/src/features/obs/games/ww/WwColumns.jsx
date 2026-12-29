import ResultArt from "../../shared/ResultArt.jsx";
import { memo } from "react";
import { rosterGrid } from "../../shared/rosterGrid.js";
import { Art, ArtWindow, Label } from "../../shared/OverlayParts.jsx";
import { characterKey } from "../../core/obsPresentation.js";
import OverlaySignature from "../../shared/OverlaySignature.jsx";

// Source coordinates for the 1088 × 925 two-row layout.
const portrait = "M389 35H754L688 374H389Z";
const weapon = "M758 91H1049L1004 331H711Z";

export const WwColumnDefs = memo(WwColumnDefsView);

function WwColumnDefsView({ id }) {
  return <defs>
    {Object.entries({
      steel: ["#42474e","#16191c","#292d32","#121416"],
      face: ["#24282c","#1d2023","#181b1e"],
      gold: ["#93774f","#fceebd","#bd9552"],
      silver: ["#81858c","#f0f0f1","#888e94"],
    }).map(([key,colors]) =>
      <linearGradient key={key} id={id+key} x2=".55" y2="1">
        {colors.map((color,i)=><stop key={color} offset={i/(colors.length-1)} stopColor={color}/>)}
      </linearGradient>)}
    <g id={id+"wave"} stroke="#81f8e4" strokeWidth="4" fill="none" opacity=".88">
      <path d="M0 0Q20 0 25-4T42-1Q50 3 54-12T65 0T81 0T95-1L108 0"/>
      <path d="M0 0Q20-1 32 5T53-1T68 8T83 4T108 0M0 0H108" opacity=".6"/>
    </g>
  </defs>;
}

function Dial({ id, count, silver=false }) {
  return <g className="compact-badge" transform={`translate(${silver?885:593} 298)`}><g data-badge-size="">
    <path d="M43 0H178L135 116H0Z" stroke={silver?"#ced1d6":"#65686c"}
      strokeWidth="2" fill={`url(#${id}${silver?"silver":"gold"})`}/>
    <path d="M52 15H158L127 102H20Z" stroke="#fff" strokeOpacity=".65" strokeWidth="1.4" fill="none"/>
    <Label center counter x={89} y={89} size={88} max={100} fill="#191b1e">{count}</Label>
  </g></g>;
}

export const WwColumnPair = memo(WwColumnPairView);

function WwColumnPairView({tightGear=false,weaponOnly=false, id, item, gear, count, copies }) {
  const frame=gear
    ? "M369 43L397 15H732L765 49H1040L1069 78V152L1058 163V269L1069 280V363L1040 392H528L517 381H397L369 353V282L381 270V141L369 129Z"
    : "M369 43L397 15H738L766 43L699 391H397L369 363V282L381 270V141L369 129Z";
  return <>
    <path d={frame} fill={`url(#${id}steel)`} stroke="#a5c9c8" strokeWidth="4"/>
    <path data-awakened-face="" d={gear
      ? "M381 49L403 26H727L761 60H1035L1058 83V354L1031 380H401L381 360Z"
      : "M381 49L403 26H733L754 47L689 380H401L381 360Z"}
      fill={`url(#${id}face)`} stroke="#60676e" strokeWidth="1.5"/>
    {gear && <ResultArt count={copies} data-equipment={gear.id}>
      <path d="M753 52H839L851 65H766ZM967 69H990V74H967ZM1045 188H1048V207H1045ZM1045 212H1048V242H1045Z" fill="#595f65"/>
      <path d="M721 35L757 72H948M951 72H963M994 72H1004M1009 72H1030L1046 89M1046 249V353L1030 369H712M711 341H1004" fill="none" stroke="#666d74" strokeWidth="1.3"/>
      <path d={weapon} fill="#191b1d" stroke="#626970" strokeWidth="1.6"/>
      <path d="M764 95H813L794 111H763ZM994 95H1044L1043 111H1012Z" fill="#64686c"/>
      <path d="M805 100H1000M772 131V122H782M1010 122H1020V131M750 291H843L856 281H990M765 310H795" fill="none" stroke="#727980"/>
      <use href={"#"+id+"wave"} transform="translate(748 205) scale(.62 1)"/>
      <use href={"#"+id+"wave"} transform="translate(941 205) scale(.62 1)"/>
      <ArtWindow bounds={[711,91,338,240]} outline={weapon}>
        <Art game="ww" item={gear} equipment box={[tightGear?728:743,103,270,202]} fallbackBox={[758,94,238,239]}
          preserveAspectRatio="xMidYMid meet" fallbackFill="#cec9bd"/>
      </ArtWindow>
      <Dial id={id} silver count={copies}/>
    </ResultArt>}
    {!weaponOnly&&<ResultArt count={count} className="obs-limited">
      <ArtWindow bounds={[389,35,365,339]} outline={portrait}>
        <Art game="ww" item={item} box={[item.slug==="shorekeeper"?339:389,-45,365,584]} fallbackBox={[389,35,365,339]}
          preserveAspectRatio="xMidYMin slice" fallbackFill="#cec9bd"/>
      </ArtWindow>
      <path d={portrait} stroke="#878b8d" strokeWidth="2" fill="none"/>
      <path data-awakened-seam="" data-awakened-edge="" d="M398 44H744L682 365H398Z" fill="none" stroke="#b0ffef" strokeWidth="4" opacity=".85"/>
      <path d="M398 44H453L449 47H401V114H398ZM686 44H744L739 71V47H690ZM379 318H382V337H379Z" fill="#656a70"/>
      <path d="M410 389H452L460 378L469 398L479 369L489 391L495 382L502 389H557" stroke="#97f5e4" fill="none" strokeWidth="5"/>
      <Dial id={id} count={count}/>
    </ResultArt>}
  </>;
}

export default function WwColumns({ id, stats, statsH, entries, scores, rateEffect, connection, description, options, materials }) {
  const hasGear=entries.some(entry=>entry.gear);
  const grid = rosterGrid(entries.length, hasGear ? 736 : 438, 426, 12, statsH ? 513 : 0);
  const offsetY = Math.max(0, (grid.rows * 426 - statsH) / 2);
  const left=statsH ? -148 : entries.length ? 352 : 0;
  const right=entries.length ? (hasGear?1088:790) : 365;
  const height=Math.max(statsH, grid.rows*426, 14)+73;
  return <div className="obs-page" data-obs-game="ww" data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game="ww" data-layout="compact-columns" data-high-luck={rateEffect||undefined}
      data-connection-state={connection} data-roster-count={entries.length} role="img" aria-label={description}
      viewBox={`${left} 0 ${right-left+grid.extraWidth} ${height}`} preserveAspectRatio="xMidYMid meet">
      {materials}
      <WwColumnDefs id={id}/>
      <g transform={`translate(0 ${offsetY})`}>{stats}</g>
      <g className="obs-limited-column">{entries.map(({item,gear},i)=>
        <g key={characterKey(item)} className="compact-pair obs-roster-row"
          transform={grid.position(i, hasGear && !gear ? 149 : 0)}>
          <WwColumnPair {...{id,item,gear}} count={scores[characterKey(item)]??0} copies={gear ? scores["eq:"+gear.id]??0 : 0}/>
        </g>)}</g>
      {statsH>0 && <g transform={`translate(-138 ${statsH + offsetY}) scale(2.4)`}>
        <OverlaySignature game="ww" w={460*1.065/2.4} h={27} centered/>
      </g>}
    </svg>
  </div>;
}
