import { giLuckTier } from "./giLuck.js";
import "./obs-css/gi-luck.css";
import { memo, useId } from "react";
import "./obs-css/gi-comet.css";
import HydroCharacterCard from "./HydroCharacterCard.jsx";
import GiTeyvatInlay from "./GiTeyvatInlay.jsx";
import GiStatPaint from "./GiStatPaint.jsx";
import GiStandardBadge from "./GiStandardBadge.jsx";
import GiWeaponBadge from "./GiWeaponBadge.jsx";
import AwakenedMaterials from "./AwakenedMaterials.jsx";
import OverlaySignature, { COMPACT_SIGNATURE_HEIGHT } from "./OverlaySignature.jsx";
import { GI_V3, giCompactLayout, giRateTone } from "./giCompactLayout.js";
import { Art, ArtWindow, Label, Star } from "./OverlayParts.jsx";
import { characterKey } from "./obsPresentation.js";
import { getVisiblePulls } from "./obsPulls.js";
import { archPath, bevelFramePath } from "./giFrameGeometry.js";
import { polygonPath, insetPolygon, hsrPanelPoints, wwPanelPoints, wwPortraitPoints, wwGearPoints, COLUMN_PAIR, columnLayout } from "./compactColumnGeometry.js";

const THEMES = {
  gi: { edge: "#d3b27b", light: "#fff0ce", dark: "#0a1428", mid: "#354d76", win: "#ffe5a0", loss: "#ffabbc", rate: "#ffe8ad", standard: "#e2bd85", font: "Cambria, Georgia, serif", pair: 266, height: 170, cols: 4 },
  hsr: { edge: "#b6a2f2", light: "#a2f7ff", dark: "#150f30", mid: "#352064", win: "#b9f7ff", loss: "#dfc1ff", rate: "#fff5ff", standard: "#b6a2f2", font: "Arial, sans-serif", pair: 252, height: 154, cols: 4 },
  zzz: { edge: "#ff8c30", light: "#ffdc91", dark: "#201e1d", mid: "#48433f", win: "#fff0d7", loss: "#eee7d7", rate: "#fff0d7", standard: "#ff8c30", font: "Impact, Arial Narrow, sans-serif", pair: 252, height: 154, cols: 4 },
  ww: { edge: "#75bfb4", light: "#b6ffed", dark: "#081e22", mid: "#17434a", win: "#b6ffed", loss: "#ffa293", rate: "#fff0c9", standard: "#75bfb4", font: "Arial, sans-serif", pair: 252, height: 154, cols: 4 },
};
const PADDING = 14, GAP = 12, ROW_GAP = 10, STANDARD_W = 106, STANDARD_H = 100, STANDARD_GAP = 8, MAX_W = 1100;
const HEADER_SCALE = .70, HEADER_H = 112 * HEADER_SCALE;
const cut = (w,h,c=12) => `M${c} 0H${w-c}L${w} ${c}V${h-c}L${w-c} ${h}H${c}L0 ${h-c}V${c}Z`;
const url = (id,name) => `url(#${id}-${name})`;
function Defs({id,t}) {
  return <defs>
    {Object.entries({panel:[t.dark,t.mid,t.dark], metal:["#302f30","#777573","#222326"], gold:["#9a7744","#fff3c6","#c29a52"], ivory:["#fff9e8","#e9d9ad","#fff6dd"], silver:["#676c73","#e4e6e7","#92979d"], orange:["#ffb32e","#ff7620","#dd4510"], purple:["#2c2057","#44307a","#1b1637"], red:["#8e292d","#4b1a20","#201e1d"]}).map(([name,colors])=><linearGradient key={name} id={`${id}-${name}`} x1="0" y1="0" x2=".85" y2="1">{colors.map((color,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}</linearGradient>)}
    <radialGradient id={`${id}-halo`}><stop stopColor={t.light} stopOpacity=".45"/><stop offset="1" stopColor={t.light} stopOpacity="0"/></radialGradient>
    <pattern id={`${id}-dots`} width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".85" fill="#141414" opacity=".24"/><circle cx="4.5" cy="4.5" r=".85" fill="#141414" opacity=".24"/></pattern>
  </defs>;
}
function Corners({game,w,h,t}) {
  return <g pointerEvents="none">{[0,w].flatMap(x=>[0,h].map(y=><g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${x?-1:1} ${y?-1:1})`}>
    {game==="gi"?<><path d="M3 32Q3 3 32 3H48M7 24Q7 7 24 7M4 4Q18 4 19 19Q4 18 4 4Z" fill="none" stroke={t.edge} strokeWidth="1.6"/><Star x={9} y={9} size={4} fill={t.light}/></>:
      game==="zzz"?<><path d="M0 37V12L12 0H38L44 5H15L5 15V42Z" fill="#ff8626" stroke="#ffca80" strokeWidth="1.4"/><path d="M8 29V17L17 8H29" fill="none" stroke="#ffb057" strokeWidth="2"/></>:
      <><path d="M3 34V13L13 3H42" fill="none" stroke={t.edge} strokeWidth="2.5"/><path d="M8 28V16L16 8H32" fill="none" stroke={t.light} strokeWidth="1.5"/>{game==="hsr"&&<path d="M34 9l5-5M42 9l5-5" stroke={t.edge} strokeWidth="2"/>}</>}
  </g>))}</g>;
}
// A single symmetric frame for both compact stat layouts. The corners and
// side emblems retain fixed local dimensions regardless of panel width.
function GiStatFrame({width,h,t,id,vertical=false}) {
  const x=vertical?18:8, cutSize=vertical?10:22;
  const frame={x,y:2,width:width-2*x,height:h-4,cut:cutSize};
  const inset=vertical?5:8, dx=vertical?8:14, dy=vertical?11:23;
  const metal=url(id,"stat-bevel");
  const inlay=url(id,"stat-inlay");
  return <g pointerEvents="none" data-gi-frame="stats" strokeLinejoin="round">
    <path data-awakened-rim="" d={bevelFramePath(frame)} fill={metal} stroke="#584026" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path d={bevelFramePath(frame,vertical?2:3)} fill="#35271f" stroke="#fff0c5" strokeOpacity=".6" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path data-awakened-face="" d={bevelFramePath(frame,inset)} fill={inlay} stroke={t.edge} strokeOpacity=".72" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path className="gi-luck-panel-rim" d={bevelFramePath(frame)} strokeWidth="2.25" vectorEffect="non-scaling-stroke"/>
    <path className="gi-luck-panel-entry" d={bevelFramePath(frame)} pathLength="100" strokeWidth="3.5" vectorEffect="non-scaling-stroke"/>
    {[x,width-x].map(side=><g key={side} transform={`translate(${side} ${h/2})`}>
      <path d={`M0 ${-dy}L${dx} 0 0 ${dy} ${-dx} 0Z`} fill={inlay} stroke={metal} strokeWidth={vertical?1.6:2} vectorEffect="non-scaling-stroke"/>
      <g data-gi-celestial-mark=""><Star x={0} y={0} size={vertical?5.5:10} fill={t.light}/></g>
    </g>)}
  </g>;
}

function Header({game,t,id,fields,width}) {
  const h=112, icon=fields.some(field=>field.key==="win"), iconW=icon?92:0, pad=game==="gi"?38:22, pitch=(width-2*pad-iconW)/fields.length;
  const metal=url(id,"gold");
  return <g className="obs-summary" data-gi-stat-panel={game==="gi"?true:undefined} transform="translate(0 0)">
    {game==="gi"?<GiStatFrame {...{width,h,t,id}}/>:
      game==="zzz"?<><path data-awakened-face="" d={cut(width,h,16)} fill={url(id,"metal")} stroke="#88837b" strokeWidth="2.5"/><path d={`M18 17H${width-18}V95H18Z`} fill="#171717" stroke="#0d0d0e" strokeWidth="2"/>{[0,1].map(i=><g key={i} transform={i?`translate(${width-250} 101)`:`translate(105 3)`}>{Array.from({length:8},(_,j)=><path key={j} d={`M${j*18} 0h10l-8 8h-10Z`} fill="#fa882d"/>)}</g>)}</>:
      game==="hsr"?<><path data-awakened-face="" d={`M0 24L24 0H${width}V88L${width-24} 112H0Z`} fill={t.dark} stroke={t.edge} strokeWidth="3"/><path data-awakened-seam="" data-awakened-edge="" pathLength="100" d={`M8 31L30 8H${width*.67}l18 14H${width-12}M${width-8} 81L${width-30} 104H${width*.42}l-18 -14H12`} stroke="#7364ae" fill="none" strokeWidth="1.5"/><path d={`M0 28L27 2H${width*.18}M${width} 84L${width-26} 110H${width*.82}`} stroke={t.light} fill="none" strokeWidth="4"/></>:
      <><path data-awakened-face="" d={`M24 1H${width-1}L${width-24} 111H1Z`} fill={t.dark} stroke={t.edge} strokeWidth="3"/><path data-awakened-seam="" data-awakened-edge="" d={`M30 10H${width*.27}M${width*.73} 102H${width-30}`} stroke={t.light} strokeWidth="2.5"/>{Array.from({length:5},(_,i)=><path key={i} d={`M${23-i*4} ${12+i*19}l-3 11`} stroke="#ffe7a8" strokeWidth="4"/>)}</>}
    {icon&&<g transform={`translate(${pad+iconW/2-4} 56)`} aria-hidden="true">
      {game==="gi"?<><circle r="39" fill={url(id,"halo")}/><circle r="28" stroke={metal} strokeWidth="2" fill="none"/><path d="M0-39L11-11 39 0 11 11 0 39-11 11-39 0-11-11Z" fill={metal}/><Star x={0} y={0} size={21} fill="#fff7dc"/></>:game==="hsr"?<><circle r="27" fill="#2c2057" stroke={t.edge} strokeWidth="2"/><ellipse rx="42" ry="11" transform="rotate(-32)" fill="none" stroke={t.light} strokeWidth="3"/><Star x={0} y={0} size={23} fill="#fff4ff"/><Star x={26} y={-26} size={6} fill={t.light}/></>:game==="zzz"?<><path d="M-39-31H39L29 31H-39Z" fill="#1e1e1d" stroke="#69645d" strokeWidth="2"/>{[0,1,2].map(i=><path key={i} transform={`translate(${-31+i*20} -18)`} d="M0 0H9L23 18 9 36H0L13 18Z" fill={i===2?"#ff7b24":i===1?"#cbc6b9":"#77736e"}/>)}</>:<g stroke={t.light} fill={t.light}>{[-25,-12,0,12,25].map((x,i)=><Star key={x} x={x} y={0} size={i===2?10:6} fill={t.light}/>)}</g>}
    </g>}
    {fields.map(({key,label,value},i)=>{
      const x=pad+iconW+i*pitch, status=key==="status", extra=!['win','lose','rate','status'].includes(key), z=game==="zzz";
      const color=key==="win"?t.win:key==="lose"?t.loss:key==="rate"?t.rate:t.light;
      return <g key={key} transform={`translate(${x} 0)`}>
        {z&&!status&&<><rect data-awakened-face={extra||key==="lose"?undefined:""} x="4" y="22" width={pitch-8} height="68" rx="8" fill={extra?url(id,"ivory"):key==="lose"?url(id,"red"):url(id,"orange")} stroke={extra?"#ac997a":key==="lose"?"#a13b39":"#ffc26b"} strokeWidth="2"/>{!extra&&<><rect x="5" y="23" width={pitch-10} height="66" rx="7" fill={url(id,"dots")}/><path data-awakened-grain={key==="lose"?undefined:""} d={`M9 23H${pitch*.47}L${pitch*.33} 89H9Z`} fill={key==="lose"?"#92272d":"#f34c16"} opacity=".48"/></>}</>}
        {!z&&i>0&&<><path d="M0 25V87" stroke={t.edge} opacity=".62" strokeWidth="1.5"/>{game==="gi"&&<Star x={0} y={56} size={9} fill={t.light}/>}</>}
        {status?<Label center x={pitch/2} y={66} size={24} max={pitch-16} fill={t.light}>{label}</Label>:<>
          <Label data-obs-role="stat-label" data-obs-stat={key} center x={pitch*.30} y={64} size={extra?20:28} max={pitch*.47} font={t.font} fill={z&&extra?"#1a1918":color}>{label}</Label>
          <Label center counter data-stat={key} className="compact-stat-value" x={pitch*.76} y={76} size={extra?47:66} max={pitch*.43} font={z?t.font:undefined} weight={700} fill={z?(extra||key!=="lose"?"#151413":"#f8edda"):color}>{value}</Label>
        </>}
      </g>;
    })}
  </g>;
}
function ArtIn({game,item,x,y,w,h,outline=undefined,radius=0,equipment=false,tilted=false,fallbackFill=undefined}) {
  // Prefer the live catalog for portraits; retain the existing themed-art fallback.
  return <ArtWindow bounds={[x,y,w,h]} outline={outline} radius={radius}>
    <Art game={game} item={item} fallbackFill={fallbackFill} catalogOnly={Boolean(item.image&&!item.alternate&&!equipment)} box={[x,y,w,h]} fit={equipment?"xMidYMid meet":"xMidYMin slice"} {...(tilted?{transform:`rotate(9 ${x+w/2} ${y+h/2})`}:{})}/>
  </ArtWindow>;
}
function Badge({game,id,t,x,y,w=76,h=54,count,equipment=false,standard=false}) {
  const gi=game==="gi", z=game==="zzz", ww=game==="ww", hsr=game==="hsr";
  const fill=gi?url(id,"ivory"):z?(standard?"#2b211d":url(id,"orange")):ww&&!standard?url(id,equipment?"silver":"gold"):hsr&&!standard?(equipment?"#202631":"#4c3925"):t.dark;
  const ink=gi?"#201c17":ww&&!standard?"#202326":hsr&&!standard?(equipment?"#dfe3e7":"#ffe7a4"):"#fff1da";
  const stroke=gi||(!standard&&hsr&&!equipment)?url(id,"gold"):equipment&&(hsr||ww)?"#c2c8ce":t.edge;
  const fontScale=standard ? .54 : equipment ? .67 : .77;
  const baseline=standard ? .70 : equipment ? .73 : .77;
  return <g transform={`translate(${x} ${y})`} className="compact-badge">
    {ww&&!standard?<><path data-awakened-dial="" d={`M15 0H${w}L${w-15} ${h}H0Z`} fill={fill} stroke={stroke} strokeWidth="2"/><path d={`M18 5H${w-7}L${w-18} ${h-5}H7Z`} fill="none" stroke="#fff9df" opacity=".75"/></>:
      <><path data-awakened-dial={z&&!standard?"":undefined} data-awakened-face={z&&!standard?undefined:""} d={cut(w,h,standard&&!gi?9:8)} fill={fill} stroke={stroke} strokeWidth="2.5"/>{!standard&&hsr&&<><path d={cut(w-8,h-8,6)} transform="translate(4 4)" fill="none" stroke={equipment?"#737b88":"#ba9e70"}/>{!equipment&&<ellipse cx={w/2} cy={h/2} rx={w*.47} ry={h*.47} fill={url(id,"halo")}/>}</>}</>}
    <Label center counter x={w/2} y={h*baseline} size={h*fontScale} max={w-(standard||equipment?15:11)}
      fill={ink} data-awakened-dark-ink={z&&!standard?"":undefined} font={z?t.font:undefined}>{standard||z?`×${count}`:count}</Label>
  </g>;
}

// Horizontal GI pair. Columnar GI is rendered exclusively by GiV3Pair.
function GiPair({item,gear,count,copies}) {
  return <>
    <g className="obs-limited">
      <HydroCharacterCard width={GI_V3.portraitWidth} height={166} {...{item,count}} widePortrait/>
    </g>
    {gear&&<g data-equipment={gear.id} transform="translate(151 24)">
      <HydroCharacterCard tier="weapon" width={100} height={110} item={gear}/>
      <GiWeaponBadge x={78} y={97} count={copies}/>
    </g>}
  </>;
}
function HsrColumnPair({t,id,item,gear,count,copies}) {
  const maskId=`hsr-panel-${useId().replace(/[^a-zA-Z0-9_-]/g,"")}`;
  const {width,gearShift}=COLUMN_PAIR.hsr;
  const w=gear?width:144;
  const geometry={cx:72,cy:73,radius:66,bottom:132};
  const arch=archPath(geometry), inner=archPath(geometry,3);
  const points=hsrPanelPoints(w);
  const panel=polygonPath(points), inset=polygonPath(insetPolygon(points,4));
  return <>
    <defs><mask id={maskId} maskUnits="userSpaceOnUse" x={-4} y={0} width={w+8} height={144}>
      <rect x={-4} y={0} width={w+8} height={144} fill="white"/>
      <path d={arch} fill="black" stroke="black" strokeWidth="5" strokeLinejoin="round"/>
    </mask></defs>
    <path data-awakened-face="" d={panel} fill={url(id,"purple")}/>
    <g mask={`url(#${maskId})`} strokeLinejoin="round">
      <path d={panel} fill="none" stroke={t.edge} strokeWidth="2"/>
      <path data-awakened-seam="" data-awakened-edge="" pathLength="100" d={inset} fill="none" stroke="#7766b4" strokeWidth="1"/>
    </g>
    <g className="obs-limited">
      <path d={arch} fill="#28243e" stroke={t.light} strokeWidth="2"/>
      <path d={archPath({...geometry,radius:63,bottom:129})} fill="none" stroke="#b6a2f2" strokeWidth=".9" opacity=".86"/>
      <ArtIn game="hsr" item={item} x={6} y={7} w={132} h={125} outline={inner}/>
      <path d={inner} fill="none" stroke={t.edge} strokeWidth=".8"/>
      <path d="M2 101V95l8-8h15M142 101V95l-8-8h-15" fill="none" stroke="#a2f7ff" strokeWidth="1.3" strokeLinejoin="round"/>
      <Star x={72} y={7} size={7} fill="#f9df9c"/>
      <Badge game="hsr" {...{id,t,count}} x={92} y={105} w={51} h={38}/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <g transform={`translate(${165-gearShift} 22) rotate(7 38 50)`}>
        <path d="M0 12 12 0H66L78 12V93L66 105H12L0 93Z" fill="#29283d" stroke="#b6a2f2" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M4 14 14 4H64L74 14V91L64 101H14L4 91Z" fill="#171b2b" stroke="#e4e5e9" strokeWidth="1" strokeLinejoin="round"/>
        <ArtIn game="hsr" item={gear} x={4} y={4} w={70} h={97} equipment/>
        <path d="M1 22V12L12 1H27M77 22V12L66 1H51M1 83V93L12 104H27M77 83V93L66 104H51" fill="none" stroke="#a2f7ff" strokeWidth="1.5" strokeLinejoin="round"/>
        <path d="M39 2l3 4-3 4-3-4ZM39 95l3 4-3 4-3-4Z" fill="#d9cfff" stroke="#7766b4" strokeWidth=".7"/>
      </g>
      <Badge game="hsr" {...{id,t}} x={194-gearShift} y={94} w={51} h={38} count={copies} equipment/>
    </g>}
  </>;
}
function HsrPair({t,id,item,gear,count,copies,columnar=false}) {
  if(columnar) return <HsrColumnPair {...{t,id,item,gear,count,copies}}/>;
  const w=gear?252:144, arch="M6 132V73A66 66 0 0 1 138 73V132Z";
  return <>
    <path data-awakened-face="" d={cut(w,116,10)} transform="translate(0 20)" fill={url(id,"purple")} stroke={t.edge} strokeWidth="2"/>
    <path data-awakened-seam="" data-awakened-edge="" pathLength="100" d={cut(w-8,108,7)} transform="translate(4 24)" fill="none" stroke="#7766b4"/>
    <g transform="translate(0 20) scale(.65)"><Corners game="hsr" w={w/.65} h={116/.65} t={t}/></g>
    <g className="obs-limited"><path d={arch} fill="#143139" stroke={t.light} strokeWidth="3"/>
      <ArtIn game="hsr" item={item} x={6} y={7} w={132} h={125} outline={arch}/>
      <path d={arch} fill="none" stroke={t.edge} strokeWidth="1.6"/><Star x={72} y={7} size={7} fill="#f9df9c"/>
      <Badge game="hsr" {...{id,t,count}} x={92} y={105} w={51} h={38}/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <g transform="translate(165 22) rotate(7 38 50)"><rect width="78" height="105" fill="#333348" stroke="#acb7c5" strokeWidth="2"/><rect x="3" y="3" width="72" height="99" fill="#1c1f2b" stroke="#e4e5e9"/><ArtIn game="hsr" item={gear} x={4} y={4} w={70} h={97} equipment/></g>
      <Badge game="hsr" {...{id,t}} x={199} y={105} w={51} h={38} count={copies} equipment/>
    </g>}
  </>;
}
function ZzzPair({t,id,item,gear,count,copies,columnar=false}) {
  const plate=(w,h)=><><path data-awakened-rim="" d={cut(w,h,11)} fill={url(id,"metal")} stroke="#7d7771" strokeWidth="2"/><path data-awakened-face="" d={cut(w-8,h-8,7)} transform="translate(4 4)" fill="#232221" stroke="#101010" strokeWidth="1.5"/>{[9,w-9].flatMap(x=>[9,h-9].map(y=><g key={`${x}-${y}`}><circle cx={x} cy={y} r="2.5" fill="#55524e" stroke="#141414"/><path d={`M${x-1.5} ${y+1.5}l3 -3`} stroke="#171717"/></g>))}</>;
  const plateOrnaments=(w,h)=><g fill="none" stroke="#ffb057" strokeLinejoin="round" pointerEvents="none">
    <path d={`M7 26V14L14 7H31M${w-7} 26V14L${w-14} 7H${w-31}M7 ${h-26}V${h-14}L14 ${h-7}H31M${w-7} ${h-26}V${h-14}L${w-14} ${h-7}H${w-31}`} strokeWidth="1.6"/>
    <path d={`M12 4H34l-8 7H12ZM${w-12} 4H${w-34}l8 7h10M12 ${h-4}H34l-8-7H12ZM${w-12} ${h-4}H${w-34}l8-7h10`} fill="#ff8626" strokeWidth=".8"/>
  </g>;
  return <><g className="obs-limited">{plate(144,137)}<ArtIn game="zzz" item={item} x={9} y={9} w={126} h={116} radius={5}/><g transform="scale(.7)"><Corners game="zzz" w={144/.7} h={137/.7} t={t}/></g>{plateOrnaments(144,137)}<Badge game="zzz" {...{id,t,count}} x={columnar?72:79} y={104} w={63} h={38}/></g>
    {gear&&<g data-equipment={gear.id} transform="translate(145 17)">{plate(107,119)}<ArtIn game="zzz" item={gear} x={8} y={8} w={91} h={98} equipment/>{plateOrnaments(107,119)}<Badge game="zzz" {...{id,t}} x={44} y={87} w={61} h={38} count={copies} equipment/></g>}</>;
}
function WwColumnPair({t,id,item,gear,count,copies}) {
  const {width,gearShift}=COLUMN_PAIR.ww;
  const w=gear?width:144, points=wwPanelPoints(w,Boolean(gear));
  const portraitPoints=wwPortraitPoints(), gearPoints=wwGearPoints();
  const outline=polygonPath(portraitPoints), equipmentOutline=polygonPath(gearPoints);
  const portraitInset=polygonPath(insetPolygon(portraitPoints,3.2));
  const equipmentInset=polygonPath(insetPolygon(gearPoints,3.2));
  return <>
    <path d={polygonPath(points)} fill={t.dark} stroke="#66888a" strokeWidth="2" strokeLinejoin="round"/>
    <path data-awakened-face="" d={polygonPath(insetPolygon(points,4))} fill={url(id,"panel")} stroke={t.edge} strokeWidth="1" strokeLinejoin="round"/>
    <path data-awakened-seam="" data-awakened-edge="" d={polygonPath(insetPolygon(points,8))} fill="none" stroke="#b6ffed" strokeWidth=".7" strokeLinejoin="round" opacity=".5"/>
    <g className="obs-limited">
      <ArtIn game="ww" item={item} x={7} y={8} w={130} h={121} outline={outline} fallbackFill={t.rate}/>
      <path d={outline} fill="none" stroke={t.edge} strokeWidth="1.5"/>
      <path d={portraitInset} fill="none" stroke="#b6ffed" strokeWidth=".7" opacity=".78"/>
      <Badge game="ww" {...{id,t,count}} x={80} y={102} w={63} h={41}/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <path d={equipmentOutline} fill="#071c20" stroke="#477c7d" strokeWidth="1.4"/>
      <ArtIn game="ww" item={gear} x={130-gearShift} y={30} w={108} h={85} outline={equipmentOutline} equipment fallbackFill={t.rate}/>
      <path d={equipmentInset} fill="none" stroke="#b6ffed" strokeWidth=".8" opacity=".75"/>
      <path d={`M${gearPoints[0][0]+2} 29h18l-7 6h-11ZM${gearPoints[1][0]-2} 29h-18l7 6h11ZM${gearPoints[3][0]+2} 116h18l-7-6h-11ZM${gearPoints[2][0]-2} 116h-18l7-6h11Z`} fill="#75bfb4" opacity=".9"/>
      <Badge game="ww" {...{id,t}} x={187-gearShift} y={102} w={63} h={41} count={copies} equipment/>
    </g>}
  </>;
}
function WwPair({t,id,item,gear,count,copies,columnar=false}) {
  if(columnar) return <WwColumnPair {...{t,id,item,gear,count,copies}}/>;
  const w=gear?252:144, outline="M7 8H137L115 129H7Z";
  return <><path d={`M10 1H129L141 13H${w-10}L${w} 24V125L${w-10} 135H10L0 125V11Z`} fill={url(id,"metal")} stroke="#66888a" strokeWidth="2"/>
    <path data-awakened-face="" d={`M6 7H127L139 19H${w-12}L${w-6} 26V120L${w-12} 129H6Z`} fill={url(id,"panel")} stroke={t.edge} strokeWidth="1.5"/>
    {gear&&<path data-awakened-seam="" data-awakened-edge="" d="M145 16H225M214 127H240l5-6V36" fill="none" stroke={t.light} strokeWidth="2"/>}
    <g className="obs-limited"><ArtIn game="ww" item={item} x={7} y={8} w={130} h={121} outline={outline}/><path d={outline} fill="none" stroke={t.edge} strokeWidth="1.5"/><Badge game="ww" {...{id,t,count}} x={80} y={102} w={63} h={41}/></g>
    {gear&&<g data-equipment={gear.id}><path d="M147 28H245L234 117H137Z" fill="#071c20" stroke="#477c7d" strokeWidth="1.4"/><ArtIn game="ww" item={gear} x={145} y={30} w={96} h={85} equipment/><Badge game="ww" {...{id,t}} x={187} y={102} w={63} h={41} count={copies} equipment/></g>}
  </>;
}
const PAIRS={gi:GiPair,hsr:HsrPair,zzz:ZzzPair,ww:WwPair};
const SOLO={gi:170,hsr:144,zzz:144,ww:144};
function StandardCard({game,t,id,item,count}) {
  const w=STANDARD_W,h=game==="gi"?98:STANDARD_H-12;
  return <g className="obs-standard" data-gi-standard={game==="gi"?(count>0?"owned":"empty"):undefined}>
    {game==="gi" ? <HydroCharacterCard tier="standard" width={w} height={h} {...{item}} owned={count>0} widePortrait/> : <>
      <rect data-awakened-face="" x="1" y="1" width={w-2} height={h-2} rx={5} fill="#151622" stroke={t.standard} strokeWidth="2.8"/>
      <g className={count>0?"obs-owned":"obs-unowned"}><ArtIn game={game} item={item} x={5} y={5} w={w-10} h={h-10} radius={5}/></g>
      <g transform="scale(.65)"><Corners {...{game,t}} w={w/.65} h={h/.65}/></g>
    </>}
    {game==="gi"?<GiStandardBadge x={w/2-16} y={h-25} width={58} height={30} count={count}/>:
      <Badge {...{game,id,t,count}} x={w/2-29} y={h-20} w={58} h={30} standard/>}
  </g>;
}
function balancedRows(entries,cols) {
  const result=[]; let at=0;
  while(at<entries.length){const remaining=entries.length-at, n=Math.ceil(remaining/Math.ceil(remaining/cols));result.push(entries.slice(at,at+n));at+=n;}
  return result;
}
function rowWidth(row,gap){return row.reduce((n,e)=>n+e.width,0)+Math.max(0,row.length-1)*gap;}
// Narrow only the stat column. Keep the geometry module as the source of truth
// for the pair widths, pitch, padding and vertical bounds. Never stretch SVGs.
const COLUMN_STAT_WIDTH_RATIO = .72;
const COLUMN_STAT_MIN_WIDTH = 132;
const COLUMN_SAFE_GAP = 10;
const COLUMN_MAX_GAP_TRIM = 6;

function denseColumnLayout(game,fields,entries) {
  const base=columnLayout(game,fields,entries);
  if (!fields.length || !Number.isFinite(base.statWidth) ||
      !Number.isFinite(base.statScale) || base.statScale<=0) {
    return {...base,stackedStats:false};
  }
  // Rebuild variable-width stat frames in their native coordinate system.
  // The floor leaves room for fixed bevels, GI side emblems and text.
  const statWidth=Math.min(base.statWidth,Math.max(COLUMN_STAT_MIN_WIDTH,Math.round(base.statWidth*COLUMN_STAT_WIDTH_RATIO)));
  const statReduction=(base.statWidth-statWidth)*base.statScale;
  const originalGap=entries.length?base.pairX-base.padding-base.statWidth*base.statScale:0;
  const gapTrim=entries.length?Math.min(COLUMN_MAX_GAP_TRIM,Math.max(0,originalGap-COLUMN_SAFE_GAP)):0;
  const reduction=statReduction+gapTrim;
  return {...base,
    statWidth,
    stackedStats:statWidth<base.statWidth,
    pairX:entries.length?base.pairX-reduction:base.pairX,
    width:Math.max(1,base.width-reduction),
  };
}

function VerticalStatCard({game,t,id,field,width,y,stacked=false}) {
  const z = game === "zzz", gi = game === "gi", hsr = game === "hsr", ww = game === "ww";
  const status = field.key === "status";
  const extra = !["win","lose","rate","status"].includes(field.key);
  const h = status ? 58 : (z ? 74 : 78);
  const color = field.key === "win" ? t.win : field.key === "lose" ? "#ffadb9" : field.key === "rate" || (ww && extra) ? t.rate : t.light;
  // Keep centered text clear of side emblems, diagonal corners and accents.
  const textMax = stacked ? Math.max(1,width-56) : width*.35;
  return <g transform={`translate(0 ${y})`} className="obs-summary">
    {gi ? <GiStatFrame {...{width,h,t,id}} vertical/> :
      z ? <><path data-awakened-face={status||extra||field.key==="lose"?undefined:""} d={cut(width,h,14)} fill={status?url(id,"metal"):extra?url(id,"ivory"):field.key==="lose"?"#60282e":url(id,"orange")} stroke={status?"#8d8780":extra?"#af9b7c":field.key==="lose"?"#e16a62":"#ffbf62"} strokeWidth="2.4"/><path d={cut(width-10,h-10,9)} transform="translate(5 5)" fill={status?"#141313":url(id,"dots")} stroke={field.key==="lose"?"#a54c4b":"#111"} strokeWidth="1.2"/>{!status && !extra && <path data-awakened-grain={field.key==="lose"?undefined:""} d={`M8 6H${width*.42}L${width*.28} ${h-6}H8Z`} fill={field.key==="lose"?"#92272d":"#f54f18"} opacity=".45"/>}</> :
      hsr ? <><path data-awakened-face="" d={`M0 16L18 0H${width}V${h-16}L${width-18} ${h}H0Z`} fill={t.dark} stroke={t.edge} strokeWidth="2.6"/><path data-awakened-seam="" data-awakened-edge="" pathLength="100" d={`M8 23L24 8H${width*.72}l12 10H${width-8}M${width-8} ${h-24}L${width-24} ${h-8}H${width*.28}l-12 -10H8`} stroke="#7364ae" fill="none" strokeWidth="1.2"/><path d={`M0 20L22 2H${width*.22}M${width} ${h-20}L${width-22} ${h-2}H${width*.78}`} stroke={t.light} fill="none" strokeWidth="2.6"/></> :
      <><path data-awakened-face="" d={`M18 1H${width-1}L${width-18} ${h-1}H1Z`} fill={t.dark} stroke={t.edge} strokeWidth="2.6"/><path data-awakened-seam="" data-awakened-edge="" d={`M24 8H${width*.36}M${width*.68} ${h-8}H${width-22}`} stroke={t.light} strokeWidth="2"/><path d={`M18 9l-3 11M14 28l-3 11M10 47l-3 11`} stroke="#ffe7a8" strokeWidth="3"/></>}
    {status ? <Label center x={width/2} y={h*.62} size={stacked?20:24} max={stacked?textMax:width-24} fill={gi||hsr||ww ? t.light : "#efe7d6"}>{field.label}</Label> : <>
      <Label data-obs-role="stat-label" data-obs-stat={field.key} center={stacked} x={stacked?width/2:36} y={stacked?h*.35:h*.58} size={stacked?(extra?15:17):(extra?18:21)} max={textMax} font={t.font} fill={z&&extra?"#1a1918":color}>{field.label}</Label>
      <Label counter data-stat={field.key} className="compact-stat-value" center={stacked} x={stacked?width/2:width-(gi&&field.key==="rate"?44:36)} y={stacked?h*.79:h*.70} size={stacked?(extra?32:36):(extra?42:48)} textAnchor={stacked?"middle":"end"} max={textMax} font={z?t.font:undefined} weight={700} fill={z?(extra||field.key!=="lose"?"#151413":"#f8edda"):color}>{field.value}</Label>
    </>}
  </g>;
}

// V3 is deliberately GI-column-only. Original Compact and other game paths
// remain available unchanged; no anisotropic scale or CSS clipping is added.
function GiV3Pair({item,gear,count,copies}) {
  const g=GI_V3;
  return <>
    <g className="obs-limited">
      <HydroCharacterCard width={g.portraitWidth} height={g.portraitHeight} {...{item,count}} widePortrait/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <g transform={`translate(${g.gearX} ${g.gearY}) scale(${g.gearScale})`}>
        <HydroCharacterCard tier="weapon" width={100} height={110} item={gear}/>
      </g>
      <GiWeaponBadge x={g.gearBadgeX} y={g.gearBadgeY} count={copies}/>
    </g>}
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
function GiV3Stats({id,t,blocks}) {
  const w=GI_V3.statWidth;
  const left=w/2-30, right=w/2+30;
  return blocks.map(({kind,fields,h,y})=>{
    const field=fields[0], rate=fields.find(f=>f.key==="rate");
    const outcome=fields.filter(f=>f.key==="win"||f.key==="lose");
    const rateColor=({neutral:"#e3dcc9",low:t.loss,mid:t.rate,high:"#a8edb8"})[giRateTone(rate?.value)];
    const rateLine=y=><g>
      <Label centerInk x={left} y={y} size={14} max={50} data-obs-role="stat-label" data-obs-stat="rate" fill={t.rate}>RATE</Label>
      <Label counter centerInk x={right} y={y} size={20} max={52} fitFont data-stat="rate" fill={rateColor}>{rate.value}</Label>
    </g>;
    return <g key={`${kind}-${field.key}`} className="obs-summary" data-gi-stat-panel="true" transform={`translate(0 ${y})`}>
      <GiStatFrame width={w} {...{h,t,id}} vertical/>
      <GiTeyvatInlay width={w} h={h} split={outcome.length===2} rateY={kind==="outcome"&&rate ? 65 : undefined}/>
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
        <Label x={f.key==="blas"?52:46} y={27+i*28} size={14} max={f.key==="blas"?49:55} fill={t.light} data-obs-role="stat-label" data-obs-stat={f.key}>{f.label}</Label>
        <Label counter x={w-32} y={29+i*28} size={21} max={36} fitFont textAnchor="end" fill={t.rate} className="compact-stat-value" data-stat={f.key}>{f.value}</Label>
      </g>):<Label center x={w/2} y={27} size={15} max={w-64} fill={t.light}>{field.label}</Label>}
    </g>;
  });
}
function GiV3CompactOverlay({game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}) {
  const g=GI_V3, l=giCompactLayout(fields,entries);
  const signatureWidth=l.statsW || l.pairW || l.width-2*g.padding;
  const signatureBottom=l.statsY+(l.statsW ? l.statsH : l.pairH)+COMPACT_SIGNATURE_HEIGHT;
  const height=Math.max(l.height,signatureBottom+g.padding);
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-gi-luck={game==="gi" && rateEffect ? giLuckTier(rate) : undefined} data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={limited.length} viewBox={`0 0 ${l.width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {rateEffect&&<AwakenedMaterials game={game}/>}
      {l.blocks.length>0&&<GiStatPaint id={id}/>}
      {l.blocks.length>0&&<g className="obs-stat-column" transform={`translate(${g.padding} ${l.statsY}) scale(${g.statScale})`}><GiV3Stats {...{id,t}} blocks={l.blocks}/></g>}
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${l.pairX} ${l.pairY})`}>
        {entries.map(({item,gear},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={`translate(${(l.pairW-l.widths[i])/2} ${i*g.pitch*g.pairScale}) scale(${g.pairScale})`}>
          <GiV3Pair {...{item,gear}} count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/>
        </g>;})}
      </g>}
      <g transform={`translate(${g.padding} 0)`}>
        <OverlaySignature game={game} w={signatureWidth} h={signatureBottom} compact centered/>
      </g>
    </svg>
  </div>;
}

function VerticalCompactOverlay({game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}) {
  if(game==="gi") return <GiV3CompactOverlay {...{game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}}/>;
  const Pair=PAIRS[game]??GiPair;
  const layout=denseColumnLayout(game,fields,entries);
  const {padding,statScale,statWidth,statBlocks,pairW,pitch,pairX,width,stackedStats}=layout;
  const height=layout.height+COMPACT_SIGNATURE_HEIGHT;
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-gi-luck={game==="gi" && rateEffect ? giLuckTier(rate) : undefined} data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={limited.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {rateEffect&&<AwakenedMaterials game={game}/>}
      {fields.length>0&&<g className="obs-stat-column" transform={`translate(${padding} ${padding}) scale(${statScale})`}>
        {statBlocks.map(({field,y})=><VerticalStatCard key={field.key} {...{game,t,id,field,y}} width={statWidth} stacked={stackedStats}/>)}
      </g>}
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${pairX} ${padding})`}>
        {entries.map(({item,gear,width:entryW},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={`translate(${(pairW-entryW)/2} ${i*pitch})`}>
          <Pair {...{t,id,item,gear}} columnar count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/>
        </g>;})}
      </g>}
      <OverlaySignature game={game} w={width} h={height} compact/>
    </svg>
  </div>;
}
function CompactOverlay({game,limited,standard,scores,resolveEquipment,options,rate,rateEffect,status,connection,description}) {
  const id=`compact-${useId().replace(/[^a-zA-Z0-9_-]/g,"")}`;
  const t=THEMES[game]??THEMES.gi, Pair=PAIRS[game]??GiPair;
  const fields=[];
  if(options.stats) fields.push({key:"win",label:"WIN",value:scores.win??0},{key:"lose",label:"LOSS",value:scores.lose??0},{key:"rate",label:"RATE",value:rate==null?"—":`${rate}%`});
  fields.push(...getVisiblePulls(game, scores));
  if(status&&status!=="LIVE") fields.push({key:"status",label:status});
  const entries=limited.map(item=>{const resolved=options.engines?resolveEquipment(item):null;const gear=resolved?.id?resolved:null;return {item,gear,width:gear?(options.columnar?(COLUMN_PAIR[game]?.width??t.pair):t.pair):SOLO[game]??340};});
  if (options.columnar) return <VerticalCompactOverlay {...{game,limited,scores,options,description,connection,id,t,fields,entries,rateEffect,rate}}/>;
  // Preserve pairs, balance rows, and keep every visible component inside the viewBox.
  const featured=balancedRows(entries,t.cols);
  const standardWidth=game==="gi"?142:STANDARD_W;
  const regular=balancedRows(standard.map(item=>({item,width:standardWidth})),9);
  const width=Math.min(MAX_W,Math.max(640,fields.length?Math.max(1040,fields.length*150+72):0,...featured.map(r=>rowWidth(r,GAP)+2*PADDING),...regular.map(r=>rowWidth(r,STANDARD_GAP)+2*PADDING)));
  const usable=width-2*PADDING;
  const statsBelow=!options.limitedOnly;
  let y=PADDING+(fields.length&&!statsBelow?HEADER_H+ROW_GAP:0);
  const placed=[];
  for (const row of featured) {
    const scale=Math.min(1,usable/rowWidth(row,GAP));
    placed.push({row,y,scale});
    y+=t.height*scale+ROW_GAP;
  }
  const standardScale=regular.length?Math.min(1,usable/Math.max(...regular.map(r=>rowWidth(r,STANDARD_GAP)))):1;
  const placedStandard=[];
  const standardPitch=game==="gi"?125:STANDARD_H+ROW_GAP;
  for (const row of regular) {
    placedStandard.push({row,y});
    y+=standardPitch*standardScale;
  }
  const hasRoster=placed.length>0||placedStandard.length>0;
  const trailingSpace=statsBelow&&fields.length ? HEADER_H : hasRoster ? -ROW_GAP : 0;
  const height=Math.max(80,y+PADDING+trailingSpace)+COMPACT_SIGNATURE_HEIGHT;
  const statsPanel=fields.length>0&&<g transform={`translate(${PADDING} ${statsBelow?y:PADDING}) scale(${HEADER_SCALE})`}>
    <Header {...{game,t,id,fields}} width={usable/HEADER_SCALE}/>
  </g>;
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact" data-gi-luck={game==="gi" && rateEffect ? giLuckTier(rate) : undefined} data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={limited.length+standard.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {rateEffect&&<AwakenedMaterials game={game}/>}
      {game==="gi"&&fields.length>0&&<GiStatPaint id={id}/>}
      {!statsBelow&&statsPanel}
      {placed.map(({row,y,scale},index)=>{let x=0;return <g key={`limited-${index}`} className="obs-roster-row" transform={`translate(${(width-rowWidth(row,GAP)*scale)/2} ${y}) scale(${scale})`}>{row.map(({item,gear,width:w})=>{const left=x;x+=w+GAP;const key=characterKey(item);return <g key={key} className="compact-pair" transform={`translate(${left} 0)`}><Pair {...{t,id,item,gear}} count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/></g>;})}</g>;})}
      {placedStandard.map(({row,y},index)=><g key={`standard-${index}`} className="obs-roster-row" transform={`translate(${(width-rowWidth(row,STANDARD_GAP)*standardScale)/2} ${y}) scale(${standardScale})`}>{row.map(({item},i)=><g key={characterKey(item)} transform={`translate(${i*(standardWidth+STANDARD_GAP)} 0)`}><StandardCard {...{game,t,id,item}} count={scores[characterKey(item)]??0}/></g>)}</g>)}
      {statsBelow&&statsPanel}
      <OverlaySignature game={game} w={width} h={height} compact/>
    </svg>
  </div>;
}

export default memo(CompactOverlay);
