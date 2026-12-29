import ResultArt from "../shared/ResultArt.jsx";
import { rosterGrid } from "../shared/rosterGrid.js";
import { giLuckTier } from "../games/gi/giLuck.js";
import "../styles/gi-luck.css";
import { memo, useId, useMemo } from "react";
import "../styles/gi-comet.css";
import HydroCharacterCard from "../games/gi/HydroCharacterCard.jsx";
import GiTeyvatInlay from "../games/gi/GiTeyvatInlay.jsx";
import GiStatPaint from "../games/gi/GiStatPaint.jsx";
import GiWeaponBadge from "../games/gi/GiWeaponBadge.jsx";
import AwakenedMaterials from "../shared/AwakenedMaterials.jsx";
import { HsrColumnPair, HsrColumnDefs } from "../games/hsr/HsrColumns.jsx";
import { StripFrame, StripDivider } from "../shared/StatStripArt.jsx";
import LuckMark from "../shared/LuckMark.jsx";
import ColumnOutcome from "../shared/ColumnOutcome.jsx";
import { statPanels } from "../shared/columnStatPanels.js";
import WwColumns, { WwColumnDefs, WwColumnPair } from "../games/ww/WwColumns.jsx";
import ZzzColumns, { ZzzColumnDefs, ZzzColumnPair } from "../games/zzz/ZzzColumns.jsx";
import OverlaySignature, { COMPACT_SIGNATURE_HEIGHT } from "../shared/OverlaySignature.jsx";
import { GI_PAIR_INSET, GI_V3, compactStatLayout, giCompactLayout, giRateTone } from "./giCompactLayout.js";
import { Label, Star } from "../shared/OverlayParts.jsx";
import { characterKey } from "../core/obsPresentation.js";
import { getVisiblePulls } from "../core/obsPulls.js";
import { bevelFramePath } from "../games/gi/giFrameGeometry.js";
import { COLUMN_PAIR, COLUMN_SPACING, columnLayout } from "./compactColumnGeometry.js";

// Scale the complete column artwork uniformly from its native SVG coordinates.
const THEMES = {
  gi: { edge:"#d3b27b", light:"#fff0ce", win:"#ffe5a0", loss:"#ffabbc", rate:"#ffe8ad",
    Pair:memo(GiV3Pair), Paint:GiStatPaint, x:0, scale:1, solo:GI_V3.soloWidth, pair:GI_V3.pairWidth, height:GI_V3.pitch },
  hsr: { edge:"#b6a2f2", light:"#a2f7ff", rate:"#fff5ff",
    Pair:HsrColumnPair, Paint:HsrColumnDefs, x:0, scale:1, solo:144, pair:COLUMN_PAIR.hsr.width, height:146 },
  zzz: { edge:"#ff8c30", light:"#ffdc91", rate:"#fff0d7",
    Pair:ZzzColumnPair, Paint:ZzzColumnDefs, x:375, scale:.35, solo:435, pair:745, height:417 },
  ww: { edge:"#75bfb4", light:"#b6ffed", rate:"#fff0c9",
    Pair:WwColumnPair, Paint:WwColumnDefs, x:365, scale:.36, solo:410, pair:710, height:426 },
};
const PADDING = 14, GAP = 12, ROW_GAP = 10, STANDARD_GAP = 8;
const cut = (w,h,c=12) => `M${c} 0H${w-c}L${w} ${c}V${h-c}L${w-c} ${h}H${c}L0 ${h-c}V${c}Z`;
const url = (id,name) => `url(#${id}-${name})`;
function GiStatFrame({width,h,t,id}) {
  const frame={x:18,y:2,width:width-36,height:h-4,cut:10};
  const metal=url(id,"stat-bevel");
  const inlay=url(id,"stat-inlay");
  return <g pointerEvents="none" data-gi-frame="stats" strokeLinejoin="round">
    <path data-awakened-rim="" d={bevelFramePath(frame)} fill={metal} stroke="#584026" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path d={bevelFramePath(frame,2)} fill="#35271f" stroke="#fff0c5" strokeOpacity=".6" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path data-awakened-face="" d={bevelFramePath(frame,2.5)} fill={inlay} stroke={t.edge} strokeOpacity=".72" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path className="gi-luck-panel-rim" d={bevelFramePath(frame)} strokeWidth="2.25" vectorEffect="non-scaling-stroke"/>
    <path className="gi-luck-panel-entry" d={bevelFramePath(frame)} pathLength="100" strokeWidth="3.5" vectorEffect="non-scaling-stroke"/>
  </g>;
}

function RowCard({t,id,item,gear,index,scores,standard}) {
  const count=scores[characterKey(item)]??0;
  const scale=standard ? 104/t.height : t.scale;
  const Pair=t.Pair;
  return <g className={standard?"obs-standard":"compact-pair"} data-unowned={standard && !count || undefined}
    transform={`scale(${scale}) translate(${-t.x} 0)`}>
    <Pair {...{id,index,item,gear,count}} copies={gear?scores["eq:"+gear.id]??0:0}/>
  </g>;
}

function balancedRows(entries,cols) {
  const result=[]; let at=0;
  while(at<entries.length){const remaining=entries.length-at, n=Math.ceil(remaining/Math.ceil(remaining/cols));result.push(entries.slice(at,at+n));at+=n;}
  return result;
}
function rowWidth(row,gap){return row.reduce((n,e)=>n+e.width,0)+Math.max(0,row.length-1)*gap;}
function GiV3Pair({tightGear=false,weaponOnly=false,item,gear,count,copies}) {
  const g=GI_V3;
  return <>
    {!weaponOnly&&<ResultArt count={count} className="obs-limited">
      <HydroCharacterCard width={g.portraitWidth} height={g.portraitHeight} {...{item,count}} widePortrait/>
    </ResultArt>}
    {gear&&<ResultArt count={copies} data-equipment={gear.id}>
      <g transform={`translate(${g.gearX-(tightGear?GI_PAIR_INSET:0)} ${g.gearY-(tightGear?14:0)}) scale(${g.gearScale})`}>
        <HydroCharacterCard tier="weapon" width={100} height={110} item={gear}/>
      </g>
      <GiWeaponBadge x={g.gearBadgeX-(tightGear?GI_PAIR_INSET:0)} y={g.gearBadgeY-(tightGear?14:0)} count={copies}/>
    </ResultArt>}
  </>;
}
// Original GI wish-comet vector, adapted for the BLAS row. Keep the 50×50
// source viewBox and isolate paint-server IDs from the overlay's own gradients.
function GiWishComet({id,y}) {
  return <svg x={27} y={y-11} width={22} height={22} viewBox="0 0 50 50"
    preserveAspectRatio="xMidYMid meet" overflow="hidden" data-gi-wish-comet="true" pointerEvents="none" aria-hidden="true">
    <defs>
      <linearGradient id={`${id}-wish-tail`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#438cff" stopOpacity="0"/>
        <stop offset=".48" stopColor="#ffb52e" stopOpacity=".48" className="gi-comet-0"/>
        <stop offset=".85" stopColor="#ffe08a" className="gi-comet-1"/>
        <stop offset="1" stopColor="#fffaf0"/>
      </linearGradient>
      <radialGradient id={`${id}-wish-halo`}>
        <stop offset="0" stopColor="#ffffff" stopOpacity=".95"/>
        <stop offset=".27" stopColor="#ffe08a" stopOpacity=".85" className="gi-comet-2"/>
        <stop offset=".58" stopColor="#ffb52e" stopOpacity=".45" className="gi-comet-3"/>
        <stop offset="1" stopColor="#438cff" stopOpacity="0"/>
      </radialGradient>
      <filter id={`${id}-wish-soft`} x="-40%" y="-150%" width="180%" height="400%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation="1.7"/>
      </filter>
    </defs>
    <g transform="translate(36 35) rotate(40)">
      <ellipse rx="12.5" ry="10.5" fill={`url(#${id}-wish-halo)`} className="gi-comet-4" opacity="1"/>
      <path d="M-43 0 Q-19 -6 0 -4 Q7 0 0 4 Q-19 6 -43 0Z" fill={`url(#${id}-wish-tail)`} filter={`url(#${id}-wish-soft)`}/>
      <path d="M-43 0 Q-22 -3.8 0 -2.5 L3 0 L0 2.5 Q-22 3.8 -43 0Z" fill={`url(#${id}-wish-tail)`}/>
      <path d="M-38 -2 Q-20 -7 -3 -2 M-34 3 Q-18 6 -4 2" fill="none" stroke={`url(#${id}-wish-tail)`} strokeWidth=".65" strokeLinecap="round" opacity=".85"/>
      <path d="M-28 0 Q-10 -.85 0 -1.2 L4 0 L0 1.2 Q-10 .85 -28 0Z" fill="#fffdf4" opacity=".9"/>
      <g fill="#ffe08a" className="gi-comet-5">
        <path d="M-13 -7 l.55 1.8 1.8 .55 -1.8 .55 -.55 1.8 -.55 -1.8 -1.8 -.55 1.8 -.55Z"/>
        <circle cx="-22" cy="4.5" r=".75" opacity=".8"/>
        <circle cx="-7" cy="6" r=".65" opacity=".85"/>
      </g>
      <path d="M0 -7 Q1.4 -1.5 8 0 Q1.4 1.5 0 7 Q-1.4 1.5 -8 0 Q-1.4 -1.5 0 -7Z" fill="#fffdf5"/>
      <circle r="2" fill="#fff"/>
    </g>
  </svg>;
}
// Keep the original DOUBLE/TRIPLE motifs; BLAS gets the supplied wish comet.
function GiExtraIcon({field,y,t,id}) {
  if(field.key==="blas") return <GiWishComet {...{id,y}}/>;
  const stars=field.key==="noDoi"?[[0,-3,3.4],[7,2,3.4]]:
    field.key==="noBa"?[[3,-5,3.3],[-1,2,3.1],[7,2,3.1]]:
    [[2,0,5],[8,-5,2.2]];
  return <g transform={`translate(33 ${y})`} pointerEvents="none" aria-hidden="true">
    {stars.map(([x,sy,size],i)=><Star key={i} x={x} y={sy} size={size} fill={t.light}/>)}
  </g>;
}
function ColumnStatFrame({game,id,h,split=undefined,rateY=undefined,t,width=GI_V3.statWidth}) {
  if(game==="gi") return <>
    <GiStatFrame width={width} {...{h,t,id}}/>
    <GiTeyvatInlay id={id} width={width} {...{h,split,rateY}}/>
  </>;
  const z=game==="zzz", ww=game==="ww";
  const edge=z?"#ff9b32":ww?"#cfbe9e":"#dec79d";
  const shape=ww ? `M14 1H${width-1}L${width-14} ${h-1}H1Z` : cut(width,h,z?9:13);
  return <>
    <path d={shape} fill={z?"#201e1d":ww?`url(#${id}face)`:url(id,"blue")} stroke={edge} strokeWidth="2"/>
    {z ? <>
      <path d={shape} fill={url(id,"dots")}/>
      {[0,1,2].map(i=><path key={i} d="M0 0h6l-4 7h-6Z" transform={`translate(${13+i*9} 1)`} fill={edge}/>)}
      <path d={`M${width-36} ${h-5}h28l-5 5h-28Z`} fill={edge}/>
    </> : ww ? <>
      <use href={"#"+id+"wave"} transform={`translate(${width/2-54} ${h/2})`} opacity=".25"/>
      <path d={`M20 11V6H51M${width-51} ${h-6}H${width-20}v-5`} fill="none" stroke={edge}/>
    </> : <>
      <circle cx={width/2} cy={h/2} r={h/2-4} fill="none" stroke="#84c4d7" strokeDasharray="1 3" opacity=".46"/>
      <Star x={14} y={h/2} size={5} fill={edge}/><Star x={width-14} y={h/2} size={5} fill={edge}/>
    </>}
    <g stroke={edge} opacity=".55">
      {split&&<path d="M90 12V56"/>}
      {rateY&&<path d={`M22 ${rateY}H158`}/>}
    </g>
  </>;
}

const STRIP_HEIGHT=88;

function StatStrip({game,id,t,fields,width,y,index,font=1,rows=1,inside=false,stableRate=false}) {
  const gi=game==="gi";
  const inset=gi?38:game==="hsr"?42:22;
  if(rows>1){
    const height=STRIP_HEIGHT*rows;
    const count=Math.ceil(fields.length/rows);
    return <g className="obs-summary obs-stat-strip">
      {gi?<ColumnStatFrame {...{game,id,t,width}} h={height}/>:<StripFrame {...{game,id,width,index,height}}/>}
      {Array.from({length:rows},(_,i)=><g key={i}>
        {i>0&&<path d={`M${inset} ${i*STRIP_HEIGHT}h${width-inset*2}`} stroke={t.edge} opacity=".45"/>}
        <StatStrip inside {...{game,id,t,width,index,font,stableRate}} y={i*STRIP_HEIGHT} fields={fields.slice(i*count,(i+1)*count)}/>
      </g>)}
    </g>;
  }
  const pitch=(width-2*inset)/fields.length;
  const mid=STRIP_HEIGHT/2;
  return <g className={inside?undefined:"obs-summary obs-stat-strip"} transform={`translate(${inside?0:PADDING} ${y})`}>
    {inside ? null : gi ? <ColumnStatFrame {...{game,id,t,width}} h={STRIP_HEIGHT}/>
        : <StripFrame {...{game,id,width,index}} height={STRIP_HEIGHT}/>}
    {fields.map(({key,label,value,hidden},i)=>{
      const status=key==="status";
      const color=gi ? key==="rate"
        ? {neutral:"#e3dcc9",low:t.loss,mid:url(id,"stat-gold"),high:"#a8edb8"}[giRateTone(value)]
        : url(id,key==="lose"?"stat-rose":"stat-gold")
        : statPanels[game].ink;
      const ink=game==="ww"?"#d9d2c6":gi && key==="rate"?t.rate:color;
      const span=Math.min(160,pitch-16);
      const rate=key==="rate";
      // Reserve the percent sign before measuring. Exo 2 can replace Arial
      // mid-render, so use a common upper bound in narrow Studio panels.
      const rateSize=stableRate && game==="hsr"
        ? Math.min(35*font,span*.69/(1.1+.68*(String(value).length-1)))
        : 35*font;
      const center=inset+(i+.5)*pitch;
      return <g key={key} visibility={hidden?"hidden":undefined} transform={`translate(${center} ${mid})`}>
        {i>0&&<StripDivider game={game} x={-pitch/2} y={0}/>}
        {key==="blas"&&<title>Bắt Lấy Ánh Sáng</title>}
        <Label centerInk x={0} y={status?0:-18} size={(game==="zzz"?24:20)*font} max={span}
          style={{fill:ink}} data-obs-role="stat-label" data-obs-stat={key}>{label}</Label>
        {rate && <LuckMark game={game} x={-span*.37} y={14} size={Math.min(26,span*.26)}/>}
        {!status&&<Label centerInk counter fitFont x={rate?span*.12:0} y={14} size={rate?rateSize:32*font} max={rate?span*.69:span}
          data-stat={key} style={{fill:color}}>{value}</Label>}
      </g>;
    })}
  </g>;
}

// Match the native outcome panel's trim and leave space for its top and bottom edges.
const columnRows={
  hsr:{padding:12,rowHeight:32},
  zzz:{padding:18,rowHeight:36},
  ww:{padding:23,rowHeight:34},
};

function ColumnSummary({game,id,block}) {
  const {kind,fields,h,y}=block;
  const {padding,rowHeight}=columnRows[game];
  const w=GI_V3.statWidth;
  const z=game==="zzz", hsr=game==="hsr";
  const ink=statPanels[game].ink;
  const labelInk=game==="ww"?"#d9d2c6":ink;
  return <g className="obs-summary obs-column-summary" transform={`translate(0 ${y})`}>
    <StripFrame {...{game,id}} width={w} height={h} columnKind={kind}/>
    {fields.map(({key,label,value},i)=>{
      const cy=padding+(i+.5)*rowHeight;
      const status=kind==="status";
      return <g key={key} transform={`translate(0 ${cy})`}>
        {i>0 && <g transform={`translate(0 ${-rowHeight/2})`}>
          <path d="M22 0H158" stroke={hsr?"#dac499":z?"#050505":"#697179"} strokeWidth={z?2:.8} opacity=".76"/>
          {hsr && <path d="M85 0L90-2L95 0L90 2Z" fill="#272c54" stroke="#dac499" strokeWidth=".8"/>}
          {z && <path d="M22 1H158" stroke="#39393a" strokeWidth=".6"/>}
        </g>}
        <Label centerInk x={status?w/2:61} y={0} max={status?122:hsr?69:78}
          size={z?19:15} data-obs-role="stat-label" data-obs-stat={key} style={{fill:labelInk}}>{label}</Label>
        {!status && <Label centerInk counter fitFont data-stat={key} x={132} y={0} max={hsr?45:51}
          size={z?26:22} style={{fill:ink}}>{value}</Label>}
      </g>;
    })}
  </g>;
}

function ColumnStats({game,id,t,blocks,columnar=false}) {
  const gi=game==="gi";
  const w=GI_V3.statWidth;
  const left=w/2-30, right=w/2+30;
  return blocks.map(block=>{
    const {kind,fields,h,y}=block;
    if(columnar && !gi && (kind==="extras" || kind==="status")) {
      return <ColumnSummary key={kind} {...{game,id,block}}/>;
    }
    const field=fields[0], rate=fields.find(f=>f.key==="rate");
    if(!gi && kind==="outcome" && rate) return <g key={kind} transform={`translate(0 ${y})`}>
      <ColumnOutcome {...{game,id,fields}}/>
    </g>;
    const outcome=fields.filter(f=>f.key==="win"||f.key==="lose");
    const rateColor=({neutral:"#e3dcc9",low:gi?t.loss:"#ffadb9",mid:gi?url(id,"stat-gold"):"#ffda80",high:"#a8edb8"})[giRateTone(rate?.value)];
    const rateLine=y=><g>
      <LuckMark game={game} x={90} y={y} size={18}/>
      <Label centerInk x={left-5} y={y} size={14} max={42} data-obs-role="stat-label" data-obs-stat="rate" fill={t.rate}>RATE</Label>
      <Label counter centerInk x={right+6} y={y} size={21} max={48} fitFont data-stat="rate" fill={rateColor}>{rate.value}</Label>
    </g>;
    return <g key={`${kind}-${field.key}`} className="obs-summary" data-gi-stat-panel={gi||undefined} style={gi?{"--gi-stat-gold":url(id,"stat-gold"),"--gi-stat-rose":url(id,"stat-rose")}:undefined} transform={`translate(0 ${y})`}>
      <ColumnStatFrame {...{game,id,h,t}} split={outcome.length===2} rateY={kind==="outcome"&&rate ? 65 : undefined}/>
      {kind==="rate"?rateLine(h/2):kind==="outcome"?<>
        {outcome.map((f,i)=>{const x=outcome.length===1?w/2:i===0?left:right, color=f.key==="win"?t.win:t.loss;return <g key={f.key}>
          <Label centerInk x={x} y={21} size={14} max={50} fill={color} data-obs-role="stat-label" data-obs-stat={f.key}>{f.label}</Label>
          <Label centerInk counter fitFont x={x} y={45} size={30} max={outcome.length===1?104:50} fill={color} className="compact-stat-value" data-stat={f.key}>{f.value}</Label>
        </g>;})}
        {rate&&rateLine(82)}
      </>:kind==="extras"?fields.map((f,i)=><g key={f.key}>
        {f.key==="blas"&&<title>Bắt Lấy Ánh Sáng</title>}
        {i>0&&<path d={`M30 ${8+i*28}H${w-30}`} stroke={t.edge} strokeOpacity=".25"/>}
        <GiExtraIcon field={f} y={22+i*28} t={t} id={id}/>
        <Label x={f.key==="blas"?52:46} y={27+i*28} size={14} max={f.key==="blas"?58:63} fill={t.light} data-obs-role="stat-label" data-obs-stat={f.key}>{f.label}</Label>
        <Label counter x={w-32} y={29+i*28} size={21} max={33} fitFont textAnchor="end" fill={t.rate} className="compact-stat-value" data-stat={f.key}>{f.value}</Label>
      </g>):<Label center x={w/2} y={27} size={15} max={w-64} fill={t.light}>{field.label}</Label>}
    </g>;
  });
}
function GiV3CompactOverlay({game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}) {
  const g=GI_V3, l=giCompactLayout(fields,entries);
  const signatureWidth=l.statsW || l.pairW || l.width-2*g.padding;
  const statsY=l.statsY+Math.max(0,(l.pairH-l.statsH-COMPACT_SIGNATURE_HEIGHT)/2);
  const signatureBottom=l.statsW ? statsY+l.statsH+COMPACT_SIGNATURE_HEIGHT : 0;
  const height=Math.max(l.height,signatureBottom+g.padding);
  // The side diamonds sit 10 units inside the stats column.
  const trim=g.padding-6;
  const leftTrim=trim+(l.statsW ? 10*g.statScale : 0);
  const viewBox=[leftTrim,trim,l.width-leftTrim-trim,height-2*trim].join(" ");
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-gi-luck={rateEffect ? giLuckTier(rate) : undefined} data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={limited.length} viewBox={viewBox} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      {rateEffect&&<AwakenedMaterials game={game}/>}
      {l.blocks.length>0&&<GiStatPaint id={id}/>}
      {l.blocks.length>0&&<g className="obs-stat-column" transform={`translate(${g.padding} ${statsY}) scale(${g.statScale})`}><ColumnStats {...{game,id,t}} blocks={l.blocks}/></g>}
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${l.pairX} ${l.pairY})`}>
        {entries.map(({item,gear},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={`${l.grid.position(i,(l.pairW-l.widths[i])/2)} scale(${g.pairScale})`}>
          <t.Pair {...{item,gear}} count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/>
        </g>;})}
      </g>}
      {l.statsW>0 && <g transform={`translate(${g.padding} 0)`}>
        <OverlaySignature game={game} w={signatureWidth} h={signatureBottom} centered/>
      </g>}
    </svg>
  </div>;
}

function VerticalCompactOverlay({game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}) {
  if(game==="gi") return <GiV3CompactOverlay {...{game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}}/>;

  const panel=statPanels[game];
  const scale=panel.width*panel.scale/GI_V3.statWidth;
  const {blocks,statsW,statsH:contentH}=compactStatLayout(fields,scale,panel.height*GI_V3.statWidth/panel.width,columnRows[game]);
  const top=entries.length?panel.top:COLUMN_SPACING.padding;
  const statsH=blocks.length?contentH+top:0;
  const stats=blocks.length>0&&<g className="obs-stat-column" transform={`translate(${panel.x} ${top}) scale(${scale})`}>
    <ColumnStats {...{game,id,t,blocks}} columnar/>
  </g>;
  if(game==="ww"||game==="zzz") {
    const Columns=game==="ww"?WwColumns:ZzzColumns;
    return <Columns {...{id,stats,statsH,entries,scores,rateEffect,connection,description,options}} materials={rateEffect && <AwakenedMaterials game={game}/>}/>;
  }
  const layout=columnLayout(game,[],entries);
  const {padding,pairW,pitch}=layout;
  const grid=rosterGrid(entries.length,pairW,pitch,COLUMN_SPACING.gap,statsW);
  const pairX=padding+statsW+(statsW&&pairW?COLUMN_SPACING.gap:0);
  const width=Math.max(80,pairX+pairW+grid.extraWidth+padding);
  const statsOffset=Math.max(0,(grid.rows*pitch-statsH-COMPACT_SIGNATURE_HEIGHT)/2);
  const height=Math.max(layout.height-(entries.length-grid.rows)*pitch,statsH+COMPACT_SIGNATURE_HEIGHT+padding);
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={limited.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <HsrColumnDefs id={id}/>
      {rateEffect&&<AwakenedMaterials game={game}/>}
      <g transform={`translate(0 ${statsOffset})`}>{stats}</g>
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${pairX} ${padding})`}>
        {entries.map(({item,gear,width:entryW},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={grid.position(i,(pairW-entryW)/2)}>
          <HsrColumnPair {...{id,item,gear}} count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/>
        </g>;})}
      </g>}
      {statsH>0 && <g transform={`translate(${panel.x} ${statsOffset})`}>
        <OverlaySignature game={game} w={statsW} h={statsH+COMPACT_SIGNATURE_HEIGHT} centered/>
      </g>}
    </svg>
  </div>;
}
function CompactOverlay({game,limited,standard,scores,resolveEquipment,options,rate,rateEffect=undefined,status,connection,description}) {
  const id=`compact-${useId().replace(/[^a-zA-Z0-9_-]/g,"")}`;
  const t=THEMES[game]??THEMES.gi, Paint=t.Paint;
  const fields=[];
  if(options.stats) fields.push({key:"win",label:"WIN",value:scores.win??0},{key:"lose",label:"LOSS",value:scores.lose??0},{key:"rate",label:"RATE",value:rate==null?"—":`${rate}%`});
  fields.push(...getVisiblePulls(game, scores));
  if(status&&status!=="LIVE") fields.push({key:"status",label:status});
  const entries=useMemo(()=>limited.map((item,index)=>{
    const resolved=options.engines?resolveEquipment(item):null;
    const gear=resolved?.id?resolved:null;
    return {item,gear,index,width:(gear?t.pair:t.solo)*t.scale};
  }),[limited,options.engines,resolveEquipment,t]);
  if (options.columnar) return <VerticalCompactOverlay {...{game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}}/>;
  // Keep a readable native cell instead of shrinking the entire row to a width cap.
  const featured=balancedRows(entries,Math.max(4, Math.ceil(Math.sqrt(entries.length))));
  const standardWidth=t.solo*104/t.height;
  const regular=balancedRows(standard.map((item,index)=>({item,index,width:standardWidth})),9);

  // Compact Limited keeps the original framed statistics panels.
  const panel=statPanels[game];
  const outcomeHeight=panel ? panel.height*GI_V3.statWidth/panel.width : 104;
  const {blocks}=compactStatLayout(fields,1,outcomeHeight);
  const panels=blocks.flatMap(block=>block.kind==="extras"
    ? balancedRows(block.fields,3).map(group=>({...block,fields:group,h:16+group.length*28}))
    : [block]);
  const statRows=options.limitedOnly?balancedRows(panels,5):[];
  const strips=options.limitedOnly ? [] : balancedRows(fields,7);
  const statScale=options.limitedOnly ? 1.05 : 1;
  const statPitch=GI_V3.statWidth+(game==="gi"?-8:GAP);
  const width=2*PADDING+Math.max(160,
    ...strips.map(row=>Math.max(560,84+row.length*128)),
    ...statRows.map(row=>row.length*statPitch*statScale),
    ...featured.map(row=>rowWidth(row,GAP)),
    ...regular.map(row=>rowWidth(row,STANDARD_GAP)));
  const usable=width-2*PADDING;
  const statHeights=statRows.map(row=>Math.max(...row.map(block=>block.h)));
  const statsHeight=strips.length*(STRIP_HEIGHT+ROW_GAP)+statHeights.reduce((sum,h)=>sum+h*statScale+ROW_GAP,0);
  const rosterTop=PADDING+(options.limitedOnly?statsHeight:0);
  const standardTop=rosterTop+featured.length*(t.height*t.scale+ROW_GAP);
  const rosterBottom=standardTop+regular.length*(104+ROW_GAP);
  const statsTop=options.limitedOnly?PADDING:rosterBottom;
  const height=Math.max(80,Math.max(rosterBottom,statsTop+statsHeight)+PADDING-ROW_GAP)+COMPACT_SIGNATURE_HEIGHT;
  function statRow(row,index) {
    const h=statHeights[index];
    const top=statsTop+statHeights.slice(0,index).reduce((sum,value)=>sum+value*statScale+ROW_GAP,0);
    return <g key={index} className="obs-stat-column" transform={`translate(${(width-row.length*statPitch*statScale)/2} ${top}) scale(${statScale})`}>
      {row.map((block,i)=><g key={block.fields[0].key} transform={`translate(${i*statPitch+(statPitch-GI_V3.statWidth)/2} 0)`}>
        <ColumnStats {...{game,id,t}} blocks={[{...block,y:(h-block.h)/2}]}/>
      </g>)}
    </g>;
  }
  function rosterRows(rows,isStandard) {
    const gap=isStandard?STANDARD_GAP:GAP;
    return rows.map((row,index)=>{
      const top=(isStandard?standardTop:rosterTop)+index*((isStandard?104:t.height*t.scale)+ROW_GAP);
      let x=0;
      return <g key={index} className="obs-roster-row" transform={`translate(${(width-rowWidth(row,gap))/2} ${top})`}>
        {row.map(entry=>{
          const left=x;
          x+=entry.width+gap;
          return <g key={characterKey(entry.item)} transform={`translate(${left} 0)`}>
            <RowCard {...entry} {...{t,id,scores}} standard={isStandard}/>
          </g>;
        })}
      </g>;
    });
  }
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact" data-gi-luck={game==="gi" && rateEffect ? giLuckTier(rate) : undefined} data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={limited.length+standard.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      {rateEffect&&<AwakenedMaterials game={game}/>}
      <Paint id={id}/>
      {options.limitedOnly && statRows.map(statRow)}
      {rosterRows(featured,false)}
      {rosterRows(regular,true)}
      {strips.map((row,i)=><StatStrip key={i} {...{game,id,t}} fields={row} width={usable} y={statsTop+i*(STRIP_HEIGHT+ROW_GAP)} index={i}/>)}
      <OverlaySignature game={game} w={width} h={height}/>
    </svg>
  </div>;
}

export default memo(CompactOverlay);

export { StatStrip };
export function OverlayThemes(){return THEMES;}
