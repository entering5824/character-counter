import { useId } from "react";
import { GI_V3, giCompactLayout, giRateTone } from "./giCompactLayout.js";
import { Art, ArtWindow, Label, Star } from "./OverlayParts.jsx";
import { characterKey } from "./obsPresentation.js";
import { getVisiblePulls } from "./obsPulls.js";
import { archPath, archShoulder, bevelFramePath, mirroredCorners } from "./giFrameGeometry.js";
import { GI_BOTTOM, GI_BOTTOM_RADIUS, roundedArchPath, polygonPath, insetPolygon, hsrPanelPoints, wwPanelPoints, wwPortraitPoints, wwGearPoints, giBadgeSparkles, GI_BADGE_SPARKLE_PATH, giEquipmentFrame, COLUMN_PAIR, columnLayout } from "./compactColumnGeometry.js";

const THEMES = {
  gi: { edge: "#e8c47c", light: "#fff1c5", dark: "#09183a", mid: "#21578b", win: "#ffe5a0", loss: "#ffabbc", rate: "#ffe8ad", standard: "#eacb83", font: "Cambria, Georgia, serif", pair: 252, height: 154, cols: 4 },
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
function GiStatFrame({width,h,t,id,vertical=false,emphasized=false}) {
  const x=vertical?18:8, cutSize=vertical?10:22;
  const frame={x,y:2,width:width-2*x,height:h-4,cut:cutSize};
  const inset=vertical?5:8, dx=vertical?8:14, dy=vertical?11:23;
  const metal=url(id,"gold");
  return <g pointerEvents="none" data-gi-frame="stats" strokeLinejoin="round">
    <path d={bevelFramePath(frame)} fill={t.dark} stroke={metal} strokeWidth={emphasized?3:vertical?2:3} vectorEffect="non-scaling-stroke"/>
    <path d={bevelFramePath(frame,inset)} fill="none" stroke={t.edge} strokeWidth={emphasized?1.25:1} vectorEffect="non-scaling-stroke"/>
    {[x,width-x].map(side=><g key={side} transform={`translate(${side} ${h/2})`}>
      <path d={`M0 ${-dy}L${dx} 0 0 ${dy} ${-dx} 0Z`} fill="#20345e" stroke={metal} strokeWidth={emphasized?1.5:vertical?1:1.5} vectorEffect="non-scaling-stroke"/>
      <Star x={0} y={0} size={vertical?5.5:10} fill={t.light}/>
    </g>)}
  </g>;
}

function GiShoulders({arch,t,columnar=false}) {
  return <g pointerEvents="none" data-gi-frame="shoulders">
    {[-1,1].map(side=>{
      const {x,y,angle}=archShoulder(arch,side,columnar?1:10);
      return <g key={side} transform={`translate(${x} ${y}) rotate(${angle})${columnar?" scale(.7)":""}`}>
        <path d="M-8 0Q-3 -4 0 0Q3 -4 8 0Q3 4 0 0Q-3 4 -8 0Z" fill="#20345e" stroke={t.edge} strokeWidth=".8" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
        <Star x={0} y={0} size={2.5} fill={t.light}/>
      </g>;
    })}
  </g>;
}

function GiEquipmentCorners({t,frame}) {
  return <g pointerEvents="none" data-gi-frame="equipment-corners" fill="none" stroke={t.edge} strokeWidth=".85" strokeLinecap="round" strokeLinejoin="round">
    {mirroredCorners(frame).map(({x,y,sx,sy})=><g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
      <path d="M7 19V12Q7 7 12 7H19M10 10Q17 10 17 17Q10 17 10 10Z" vectorEffect="non-scaling-stroke"/>
      <Star x={12} y={12} size={2} fill={t.light}/>
    </g>)}
  </g>;
}

function Header({game,t,id,fields,width}) {
  const h=112, icon=fields.some(field=>field.key==="win"), iconW=icon?92:0, pad=game==="gi"?38:22, pitch=(width-2*pad-iconW)/fields.length;
  const metal=url(id,"gold");
  return <g className="obs-summary" transform="translate(0 0)">
    {game==="gi"?<GiStatFrame {...{width,h,t,id}}/>:
      game==="zzz"?<><path d={cut(width,h,16)} fill={url(id,"metal")} stroke="#88837b" strokeWidth="2.5"/><path d={`M18 17H${width-18}V95H18Z`} fill="#171717" stroke="#0d0d0e" strokeWidth="2"/>{[0,1].map(i=><g key={i} transform={i?`translate(${width-250} 101)`:`translate(105 3)`}>{Array.from({length:8},(_,j)=><path key={j} d={`M${j*18} 0h10l-8 8h-10Z`} fill="#fa882d"/>)}</g>)}</>:
      game==="hsr"?<><path d={`M0 24L24 0H${width}V88L${width-24} 112H0Z`} fill={t.dark} stroke={t.edge} strokeWidth="3"/><path d={`M8 31L30 8H${width*.67}l18 14H${width-12}M${width-8} 81L${width-30} 104H${width*.42}l-18 -14H12`} stroke="#7364ae" fill="none" strokeWidth="1.5"/><path d={`M0 28L27 2H${width*.18}M${width} 84L${width-26} 110H${width*.82}`} stroke={t.light} fill="none" strokeWidth="4"/></>:
      <><path d={`M24 1H${width-1}L${width-24} 111H1Z`} fill={t.dark} stroke={t.edge} strokeWidth="3"/><path d={`M30 10H${width*.27}M${width*.73} 102H${width-30}`} stroke={t.light} strokeWidth="2.5"/>{Array.from({length:5},(_,i)=><path key={i} d={`M${23-i*4} ${12+i*19}l-3 11`} stroke="#ffe7a8" strokeWidth="4"/>)}</>}
    {icon&&<g transform={`translate(${pad+iconW/2-4} 56)`} aria-hidden="true">
      {game==="gi"?<><circle r="39" fill={url(id,"halo")}/><circle r="28" stroke={metal} strokeWidth="2" fill="none"/><path d="M0-39L11-11 39 0 11 11 0 39-11 11-39 0-11-11Z" fill={metal}/><Star x={0} y={0} size={21} fill="#fff7dc"/></>:game==="hsr"?<><circle r="27" fill="#2c2057" stroke={t.edge} strokeWidth="2"/><ellipse rx="42" ry="11" transform="rotate(-32)" fill="none" stroke={t.light} strokeWidth="3"/><Star x={0} y={0} size={23} fill="#fff4ff"/><Star x={26} y={-26} size={6} fill={t.light}/></>:game==="zzz"?<><path d="M-39-31H39L29 31H-39Z" fill="#1e1e1d" stroke="#69645d" strokeWidth="2"/>{[0,1,2].map(i=><path key={i} transform={`translate(${-31+i*20} -18)`} d="M0 0H9L23 18 9 36H0L13 18Z" fill={i===2?"#ff7b24":i===1?"#cbc6b9":"#77736e"}/>)}</>:<g stroke={t.light} fill={t.light}>{[-25,-12,0,12,25].map((x,i)=><Star key={x} x={x} y={0} size={i===2?10:6} fill={t.light}/>)}</g>}
    </g>}
    {fields.map(({key,label,value},i)=>{
      const x=pad+iconW+i*pitch, status=key==="status", extra=!['win','lose','rate','status'].includes(key), z=game==="zzz";
      const color=key==="win"?t.win:key==="lose"?t.loss:key==="rate"?t.rate:t.light;
      return <g key={key} transform={`translate(${x} 0)`}>
        {z&&!status&&<><rect x="4" y="22" width={pitch-8} height="68" rx="8" fill={extra?url(id,"ivory"):key==="lose"?url(id,"red"):url(id,"orange")} stroke={extra?"#ac997a":key==="lose"?"#a13b39":"#ffc26b"} strokeWidth="2"/>{!extra&&<><rect x="5" y="23" width={pitch-10} height="66" rx="7" fill={url(id,"dots")}/><path d={`M9 23H${pitch*.47}L${pitch*.33} 89H9Z`} fill={key==="lose"?"#92272d":"#f34c16"} opacity=".48"/></>}</>}
        {!z&&i>0&&<><path d="M0 25V87" stroke={t.edge} opacity=".62" strokeWidth="1.5"/>{game==="gi"&&<Star x={0} y={56} size={9} fill={t.light}/>}</>}
        {status?<Label center x={pitch/2} y={66} size={24} max={pitch-16} fill={t.light}>{label}</Label>:<>
          <Label data-obs-role="stat-label" data-obs-stat={key} center x={pitch*.30} y={64} size={extra?20:28} max={pitch*.47} font={t.font} fill={z&&extra?"#1a1918":color}>{label}</Label>
          <Label center counter data-stat={key} className="compact-stat-value" x={pitch*.76} y={76} size={extra?47:66} max={pitch*.43} font={z?t.font:undefined} weight={700} fill={z?(extra||key!=="lose"?"#151413":"#f8edda"):color}>{value}</Label>
        </>}
      </g>;
    })}
  </g>;
}
function ArtIn({game,item,x,y,w,h,outline,radius=0,equipment=false,tilted=false,fallbackFill}) {
  // Prefer the live catalog for portraits; retain the existing themed-art fallback.
  return <ArtWindow bounds={[x,y,w,h]} outline={outline} radius={radius}>
    <Art game={game} item={item} fallbackFill={fallbackFill} catalogOnly={Boolean(item.image&&!item.alternate&&!equipment)} box={[x,y,w,h]} fit={equipment?"xMidYMid meet":"xMidYMin slice"} {...(tilted?{transform:`rotate(9 ${x+w/2} ${y+h/2})`}:{})}/>
  </ArtWindow>;
}
function Badge({game,id,t,x,y,w=76,h=54,count,equipment=false,standard=false,columnar=false,premium=false}) {
  const gi=game==="gi", z=game==="zzz", ww=game==="ww", hsr=game==="hsr";
  const fill=gi?url(id,"ivory"):z?(standard?"#2b211d":url(id,"orange")):ww&&!standard?url(id,equipment?"silver":"gold"):hsr&&!standard?(equipment?"#202631":"#4c3925"):t.dark;
  const ink=gi?(standard?"#201c17":"#a98136"):ww&&!standard?"#202326":hsr&&!standard?(equipment?"#dfe3e7":"#ffe7a4"):"#fff1da";
  const stroke=gi||(!standard&&hsr&&!equipment)?url(id,"gold"):equipment&&(hsr||ww)?"#c2c8ce":t.edge;
  const refined=gi&&!standard&&columnar;
  return <g transform={`translate(${x} ${y})`} className="compact-badge">
    {refined?<>
      <circle cx={w/2} cy={h/2} r={h/2} fill={fill} stroke="#d5b56b" strokeWidth={premium?3:2}/>
      <circle cx={w/2} cy={h/2} r={h/2-4.5} fill="none" stroke="#b08a43" strokeWidth="1.05"/>
      <circle cx={w/2} cy={h/2} r={h/2-5.65} fill="none" stroke="#fff7dc" strokeWidth=".65"/>
      <g data-gi-badge-sparkles="true" pointerEvents="none">
        {giBadgeSparkles(w,h).map(({x,y,angle})=><g key={angle} transform={`translate(${x} ${y}) rotate(${angle})`}>
          <path d={GI_BADGE_SPARKLE_PATH} fill="#866022" opacity=".55" transform="scale(1.10)"/>
          <path d={GI_BADGE_SPARKLE_PATH} fill="#c49a43" stroke="#fff6d8" strokeWidth=".28" strokeLinejoin="round"/>
        </g>)}
      </g>
    </>:gi&&!standard?<><circle cx={w/2} cy={h/2} r={h/2} fill={fill} stroke={stroke} strokeWidth="3"/><circle cx={w/2} cy={h/2} r={h/2-5} fill="none" stroke="#cda85c"/><Star x={w/2} y={1} size={7} fill="#ffedbd"/><Star x={w/2} y={h-1} size={7} fill="#ffedbd"/><Star x={w/2-h/2} y={h/2} size={5} fill="#ffedbd"/><Star x={w/2+h/2} y={h/2} size={5} fill="#ffedbd"/></>:
      ww&&!standard?<><path d={`M15 0H${w}L${w-15} ${h}H0Z`} fill={fill} stroke={stroke} strokeWidth="2"/><path d={`M18 5H${w-7}L${w-18} ${h-5}H7Z`} fill="none" stroke="#fff9df" opacity=".75"/></>:
      <><path d={cut(w,h,standard&&!gi?9:8)} fill={fill} stroke={stroke} strokeWidth="2.5"/>{!standard&&hsr&&<><path d={cut(w-8,h-8,6)} transform="translate(4 4)" fill="none" stroke={equipment?"#737b88":"#ba9e70"}/>{!equipment&&<ellipse cx={w/2} cy={h/2} rx={w*.47} ry={h*.47} fill={url(id,"halo")}/>}</>}</>}
    <Label center counter x={w/2} y={refined?h*.70:h*.73} size={refined?h*.62:h*.67} max={refined?h*.72:gi&&!standard?h*.78:w-15} fill={refined?"#78581d":ink} font={refined||z?t.font:undefined} weight={refined?500:700} style={premium?{fontWeight:700,stroke:"#78581d",strokeWidth:.3,paintOrder:"stroke fill"}:refined?{fontFamily:t.font,fontWeight:500}:undefined}>{standard||z?`×${count}`:count}</Label>
  </g>;
}
// A compact pair has a 144px portrait, a smaller equipment tile, and
// overlapping counters. Decorative panels never reserve a separate counter column.
// GI column-only refinement. Uniform scale keeps frame, art and clip geometry
// in one coordinate system; the counter keeps its original 44×44 dimensions.
const GI_COLUMN_GEAR_SCALE = .95;
const GI_COLUMN_PORTRAIT_BADGE_RIGHT = 145; // 95 + 44 + decorative clearance
const GI_COLUMN_GEAR_SAFE_GAP = 7;
function giColumnGearTuning(frame=giEquipmentFrame(true)) {
  const originalX=151-COLUMN_PAIR.gi.gearShift;
  // Include both the frame and the art viewport in the left bound.
  const localLeft=Math.min(frame.outer.x??0,4,5);
  const scaledLeft=originalX+localLeft*GI_COLUMN_GEAR_SCALE;
  const freeGap=Math.max(0,scaledLeft-GI_COLUMN_PORTRAIT_BADGE_RIGHT);
  const shift=Math.min(3,freeGap*.15,Math.max(0,freeGap-GI_COLUMN_GEAR_SAFE_GAP));
  // Keep the badge at the same relative anchor without scaling the badge itself.
  const badgeX=(52+22)*GI_COLUMN_GEAR_SCALE-22;
  const badgeY=(75+22)*GI_COLUMN_GEAR_SCALE-22;
  // Every rightmost gear element moves left by at least this much; round down
  // to preserve the original column's extra right-side clearance.
  const widthTrim=Math.floor(shift+Math.min(3,52-badgeX));
  return {x:originalX-shift,badgeX,badgeY,widthTrim};
}
function GiPair({t,id,item,gear,count,copies,columnar=false}) {
  const geometry={cx:72,cy:72,radius:66,bottom:columnar?GI_BOTTOM:132,corner:GI_BOTTOM_RADIUS};
  const makeArch=columnar?roundedArchPath:archPath;
  const arch=makeArch(geometry), inner=makeArch(geometry,4);
  const frame=giEquipmentFrame(columnar);
  const frameDetails=<><rect {...frame.inner} rx="4" fill="none" stroke={t.edge} strokeWidth=".9" opacity=".75" vectorEffect="non-scaling-stroke"/><GiEquipmentCorners t={t} frame={frame.outer}/></>;
  const tuning=columnar?giColumnGearTuning(frame):null;
  const gearVisual=<>
    <rect {...frame.outer} rx="8" fill={url(id,"panel")} stroke={t.edge} strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>
    <g transform={`translate(50 55)${columnar?" scale(.86)":""}`} stroke="#b9d6ee" fill="none" opacity=".28"><circle r="35"/><circle r="29"/><path d="M0-43Q6-6 43 0Q6 6 0 43Q-6 6-43 0Q-6-6 0-43Z"/></g>
    {columnar&&frameDetails}
    <ArtWindow bounds={[5,5,90,101]} radius={4}>
      <Art game="gi" item={gear} box={[4,3,92,103]} fit="xMidYMid meet"/>
    </ArtWindow>
    {!columnar&&frameDetails}
  </>;
  return <>
    <g className="obs-limited">
      <path d={arch} fill={url(id,"panel")} stroke={url(id,"gold")} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <ArtIn game="gi" item={item} x={6} y={6} w={132} h={geometry.bottom-6} outline={inner}/>
      <path d={inner} fill="none" stroke="#e3e8d2" strokeWidth=".9" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <GiShoulders arch={geometry} t={t} columnar={columnar}/>
      <Star x={72} y={7} size={9} fill={t.light}/>
      <Badge game="gi" {...{id,t,count,columnar}} x={columnar?95:97} y={99} w={44} h={44}/>
    </g>
    {gear&&<g data-equipment={gear.id} transform={`translate(${tuning?tuning.x:151} 24)`}>
      {columnar?<g transform={`scale(${GI_COLUMN_GEAR_SCALE})`}>{gearVisual}</g>:gearVisual}
      <Badge game="gi" {...{id,t,columnar}} x={tuning?tuning.badgeX:56} y={tuning?tuning.badgeY:75} w={44} h={44} count={copies} equipment/>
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
    <path d={panel} fill={url(id,"purple")}/>
    <g mask={`url(#${maskId})`} strokeLinejoin="round">
      <path d={panel} fill="none" stroke={t.edge} strokeWidth="2"/>
      <path d={inset} fill="none" stroke="#7766b4" strokeWidth="1"/>
    </g>
    <g className="obs-limited">
      <path d={arch} fill="#28243e" stroke={t.light} strokeWidth="2"/>
      <ArtIn game="hsr" item={item} x={6} y={7} w={132} h={125} outline={inner}/>
      <path d={inner} fill="none" stroke={t.edge} strokeWidth=".8"/>
      <Star x={72} y={7} size={7} fill="#f9df9c"/>
      <Badge game="hsr" {...{id,t,count}} x={92} y={105} w={51} h={38}/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <g transform={`translate(${165-gearShift} 22) rotate(7 38 50)`}><rect width="78" height="105" fill="#333348" stroke="#acb7c5" strokeWidth="2"/><rect x="3" y="3" width="72" height="99" fill="#1c1f2b" stroke="#e4e5e9"/><ArtIn game="hsr" item={gear} x={4} y={4} w={70} h={97} equipment/></g>
      <Badge game="hsr" {...{id,t}} x={194-gearShift} y={94} w={51} h={38} count={copies} equipment/>
    </g>}
  </>;
}
function HsrPair({t,id,item,gear,count,copies,columnar=false}) {
  if(columnar) return <HsrColumnPair {...{t,id,item,gear,count,copies}}/>;
  const w=gear?252:144, arch="M6 132V73A66 66 0 0 1 138 73V132Z";
  return <>
    <path d={cut(w,116,10)} transform="translate(0 20)" fill={url(id,"purple")} stroke={t.edge} strokeWidth="2"/>
    <path d={cut(w-8,108,7)} transform="translate(4 24)" fill="none" stroke="#7766b4"/>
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
  const plate=(w,h)=><><path d={cut(w,h,11)} fill={url(id,"metal")} stroke="#7d7771" strokeWidth="2"/><path d={cut(w-8,h-8,7)} transform="translate(4 4)" fill="#232221" stroke="#101010" strokeWidth="1.5"/>{[9,w-9].flatMap(x=>[9,h-9].map(y=><g key={`${x}-${y}`}><circle cx={x} cy={y} r="2.5" fill="#55524e" stroke="#141414"/><path d={`M${x-1.5} ${y+1.5}l3 -3`} stroke="#171717"/></g>))}</>;
  return <><g className="obs-limited">{plate(144,137)}<ArtIn game="zzz" item={item} x={9} y={9} w={126} h={116} radius={5}/><g transform="scale(.7)"><Corners game="zzz" w={144/.7} h={137/.7} t={t}/></g><Badge game="zzz" {...{id,t,count}} x={columnar?72:79} y={104} w={63} h={38}/></g>
    {gear&&<g data-equipment={gear.id} transform="translate(145 17)">{plate(107,119)}<ArtIn game="zzz" item={gear} x={8} y={8} w={91} h={98} equipment/><Badge game="zzz" {...{id,t}} x={44} y={87} w={61} h={38} count={copies} equipment/></g>}</>;
}
function WwColumnPair({t,id,item,gear,count,copies}) {
  const {width,gearShift}=COLUMN_PAIR.ww;
  const w=gear?width:144, points=wwPanelPoints(w,Boolean(gear));
  const outline=polygonPath(wwPortraitPoints()), equipmentOutline=polygonPath(wwGearPoints());
  return <>
    <path d={polygonPath(points)} fill={t.dark} stroke="#66888a" strokeWidth="2" strokeLinejoin="round"/>
    <path d={polygonPath(insetPolygon(points,4))} fill={url(id,"panel")} stroke={t.edge} strokeWidth="1" strokeLinejoin="round"/>
    <g className="obs-limited">
      <ArtIn game="ww" item={item} x={7} y={8} w={130} h={121} outline={outline} fallbackFill={t.rate}/>
      <path d={outline} fill="none" stroke={t.edge} strokeWidth="1.5"/>
      <Badge game="ww" {...{id,t,count}} x={80} y={102} w={63} h={41}/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <path d={equipmentOutline} fill="#071c20" stroke="#477c7d" strokeWidth="1.4"/>
      <ArtIn game="ww" item={gear} x={130-gearShift} y={30} w={108} h={85} outline={equipmentOutline} equipment fallbackFill={t.rate}/>
      <Badge game="ww" {...{id,t}} x={187-gearShift} y={102} w={63} h={41} count={copies} equipment/>
    </g>}
  </>;
}
function WwPair({t,id,item,gear,count,copies,columnar=false}) {
  if(columnar) return <WwColumnPair {...{t,id,item,gear,count,copies}}/>;
  const w=gear?252:144, outline="M7 8H137L115 129H7Z";
  return <><path d={`M10 1H129L141 13H${w-10}L${w} 24V125L${w-10} 135H10L0 125V11Z`} fill={url(id,"metal")} stroke="#66888a" strokeWidth="2"/>
    <path d={`M6 7H127L139 19H${w-12}L${w-6} 26V120L${w-12} 129H6Z`} fill={url(id,"panel")} stroke={t.edge} strokeWidth="1.5"/>
    {gear&&<path d="M145 16H225M214 127H240l5-6V36" fill="none" stroke={t.light} strokeWidth="2"/>}
    <g className="obs-limited"><ArtIn game="ww" item={item} x={7} y={8} w={130} h={121} outline={outline}/><path d={outline} fill="none" stroke={t.edge} strokeWidth="1.5"/><Badge game="ww" {...{id,t,count}} x={80} y={102} w={63} h={41}/></g>
    {gear&&<g data-equipment={gear.id}><path d="M147 28H245L234 117H137Z" fill="#071c20" stroke="#477c7d" strokeWidth="1.4"/><ArtIn game="ww" item={gear} x={145} y={30} w={96} h={85} equipment/><Badge game="ww" {...{id,t}} x={187} y={102} w={63} h={41} count={copies} equipment/></g>}
  </>;
}
const PAIRS={gi:GiPair,hsr:HsrPair,zzz:ZzzPair,ww:WwPair};
const SOLO={gi:144,hsr:144,zzz:144,ww:144};
function StandardCard({game,t,id,item,count}) {
  const w=STANDARD_W,h=STANDARD_H-12;
  return <g className="obs-standard"><rect x="1" y="1" width={w-2} height={h-2} rx={game==="gi"?10:5} fill="#151622" stroke={t.standard} strokeWidth="2.8"/><g className={count>0?"obs-owned":"obs-unowned"}><ArtIn game={game} item={item} x={5} y={5} w={w-10} h={h-10} radius={5}/></g><g transform="scale(.65)"><Corners {...{game,t}} w={w/.65} h={h/.65}/></g><Badge {...{game,id,t,count}} x={w/2-32} y={h-22} w={64} h={34} standard/></g>;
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

// Additional GI-only spacing changes. Retain the original geometry module's
// layout as a baseline; do not reduce the pitch below the native pair height.
function refineGiColumns(layout,fields,entries) {
  if (!entries.length) return layout;
  const {padding,statScale,statWidth,statBlocks,pairW,pitch,pairX,width,height}=layout;
  const gap=fields.length?pairX-padding-statWidth*statScale:0;
  const gapTrim=fields.length?Math.min(2,Math.max(0,gap*.20),Math.max(0,gap-8)):0;
  const gearTrim=entries.some(e=>e.gear)?giColumnGearTuning().widthTrim:0;
  // Recenter mixed portrait-only/portrait+gear rows within the narrower column.
  const rowWidths=entries.map(e=>e.width-(e.gear?gearTrim:0));
  const pairWidthTrim=Math.min(gearTrim,Math.max(0,pairW-Math.max(...rowWidths)));
  const pitchTrim=entries.length>1?Math.min(2,Math.max(0,(pitch-150)*.15),Math.max(0,pitch-THEMES.gi.height)):0;
  const statBottom=fields.length?Math.max(0,...statBlocks.map(({field,y})=>y+(field.key==="status"?58:78)))*statScale:0;
  // Only reclaim vertical space when the roster actually determines the height.
  const heightTrim=Math.min((entries.length-1)*pitchTrim,Math.max(0,height-Math.max(80,2*padding+statBottom+2)));
  return {...layout,pairX:pairX-gapTrim,pairW:pairW-pairWidthTrim,
    width:Math.max(1,width-gapTrim-pairWidthTrim),pitch:pitch-pitchTrim,
    height:height-heightTrim,gearTrim};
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
      z ? <><path d={cut(width,h,14)} fill={status?url(id,"metal"):extra?url(id,"ivory"):field.key==="lose"?"#60282e":url(id,"orange")} stroke={status?"#8d8780":extra?"#af9b7c":field.key==="lose"?"#e16a62":"#ffbf62"} strokeWidth="2.4"/><path d={cut(width-10,h-10,9)} transform="translate(5 5)" fill={status?"#141313":url(id,"dots")} stroke={field.key==="lose"?"#a54c4b":"#111"} strokeWidth="1.2"/>{!status && !extra && <path d={`M8 6H${width*.42}L${width*.28} ${h-6}H8Z`} fill={field.key==="lose"?"#92272d":"#f54f18"} opacity=".45"/>}</> :
      hsr ? <><path d={`M0 16L18 0H${width}V${h-16}L${width-18} ${h}H0Z`} fill={t.dark} stroke={t.edge} strokeWidth="2.6"/><path d={`M8 23L24 8H${width*.72}l12 10H${width-8}M${width-8} ${h-24}L${width-24} ${h-8}H${width*.28}l-12 -10H8`} stroke="#7364ae" fill="none" strokeWidth="1.2"/><path d={`M0 20L22 2H${width*.22}M${width} ${h-20}L${width-22} ${h-2}H${width*.78}`} stroke={t.light} fill="none" strokeWidth="2.6"/></> :
      <><path d={`M18 1H${width-1}L${width-18} ${h-1}H1Z`} fill={t.dark} stroke={t.edge} strokeWidth="2.6"/><path d={`M24 8H${width*.36}M${width*.68} ${h-8}H${width-22}`} stroke={t.light} strokeWidth="2"/><path d={`M18 9l-3 11M14 28l-3 11M10 47l-3 11`} stroke="#ffe7a8" strokeWidth="3"/></>}
    {status ? <Label center x={width/2} y={h*.62} size={stacked?20:24} max={stacked?textMax:width-24} fill={gi||hsr||ww ? t.light : "#efe7d6"}>{field.label}</Label> : <>
      <Label data-obs-role="stat-label" data-obs-stat={field.key} center={stacked} x={stacked?width/2:36} y={stacked?h*.35:h*.58} size={stacked?(extra?15:17):(extra?18:21)} max={textMax} font={t.font} fill={z&&extra?"#1a1918":color}>{field.label}</Label>
      <Label counter data-stat={field.key} className="compact-stat-value" center={stacked} x={stacked?width/2:width-(gi&&field.key==="rate"?44:36)} y={stacked?h*.79:h*.70} size={stacked?(extra?32:36):(extra?42:48)} textAnchor={stacked?"middle":"end"} max={textMax} font={z?t.font:undefined} weight={700} fill={z?(extra||field.key!=="lose"?"#151413":"#f8edda"):color}>{field.value}</Label>
    </>}
  </g>;
}

// V3 is deliberately GI-column-only. Original Compact and other game paths
// remain available unchanged; no anisotropic scale or CSS clipping is added.
function GiV3Pair({t,id,item,gear,count,copies}) {
  const g=GI_V3;
  const geometry={cx:72,cy:72,radius:66,bottom:GI_BOTTOM,corner:GI_BOTTOM_RADIUS};
  const arch=roundedArchPath(geometry), inner=roundedArchPath(geometry,4);
  // Weapon tile uses the existing full-size native frame and one uniform
  // transform for its frame, ornament, artwork and clipping window together.
  const frame=giEquipmentFrame(false);
  return <>
    <g className="obs-limited">
      <path d={arch} fill={url(id,"panel")} stroke={url(id,"gold")} strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <ArtIn game="gi" item={item} x={6} y={6} w={132} h={geometry.bottom-6} outline={inner}/>
      <path d={inner} fill="none" stroke="#e3e8d2" strokeWidth=".9" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <GiShoulders arch={geometry} t={t} columnar/>
      <Star x={72} y={7} size={9} fill={t.light}/>
      <Badge game="gi" {...{id,t,count}} columnar premium x={g.portraitBadgeX} y={g.badgeY} w={g.badgeSize} h={g.badgeSize}/>
    </g>
    {gear&&<g data-equipment={gear.id}>
      <g transform={`translate(${g.gearX} ${g.gearY}) scale(${g.gearScale})`}>
        <rect {...frame.outer} rx="8" fill={url(id,"panel")} stroke={t.edge} strokeWidth="3" vectorEffect="non-scaling-stroke"/>
        <g transform="translate(50 55)" stroke="#b9d6ee" fill="none" opacity=".28"><circle r="35"/><circle r="29"/><path d="M0-43Q6-6 43 0Q6 6 0 43Q-6 6-43 0Q-6-6 0-43Z"/></g>
        <ArtWindow bounds={[5,5,90,101]} radius={4}>
          <Art game="gi" item={gear} box={[5,5,90,101]} fit="xMidYMid meet" preserveAspectRatio="xMidYMid meet"/>
        </ArtWindow>
        <rect {...frame.inner} rx="4" fill="none" stroke={t.edge} strokeWidth=".9" opacity=".75" vectorEffect="non-scaling-stroke"/>
        <GiEquipmentCorners t={t} frame={frame.outer}/>
      </g>
      <Badge game="gi" {...{id,t}} columnar premium x={g.gearBadgeX} y={g.badgeY} w={g.badgeSize} h={g.badgeSize} count={copies} equipment/>
    </g>}
  </>;
}
// Original GI wish-comet vector, adapted for the BLAS row. Keep the 50×50
// source viewBox and isolate paint-server IDs from the overlay's own gradients.
const GI_WISH_COMET_CSS = `
@media (prefers-reduced-motion: no-preference) {
  html[data-obs-animate="1"] .obs-page:not([data-light="true"]) [data-gi-wish-comet] .gi-comet-0 { animation: gi-comet-0 6s linear infinite; }
  @keyframes gi-comet-0 { 0% { stop-color: #438cff; } 43% { stop-color: #438cff; } 55% { stop-color: #9c55ff; } 65% { stop-color: #ff5fbd; } 77% { stop-color: #ffb52e; } 92% { stop-color: #ffb52e; } 100% { stop-color: #438cff; } }
  html[data-obs-animate="1"] .obs-page:not([data-light="true"]) [data-gi-wish-comet] .gi-comet-1 { animation: gi-comet-1 6s linear infinite; }
  @keyframes gi-comet-1 { 0% { stop-color: #91d7ff; } 43% { stop-color: #91d7ff; } 55% { stop-color: #d4a0ff; } 65% { stop-color: #ff9fda; } 77% { stop-color: #ffe08a; } 92% { stop-color: #ffe08a; } 100% { stop-color: #91d7ff; } }
  html[data-obs-animate="1"] .obs-page:not([data-light="true"]) [data-gi-wish-comet] .gi-comet-2 { animation: gi-comet-2 6s linear infinite; }
  @keyframes gi-comet-2 { 0% { stop-color: #91d7ff; } 43% { stop-color: #91d7ff; } 55% { stop-color: #d4a0ff; } 65% { stop-color: #ff9fda; } 77% { stop-color: #ffe08a; } 92% { stop-color: #ffe08a; } 100% { stop-color: #91d7ff; } }
  html[data-obs-animate="1"] .obs-page:not([data-light="true"]) [data-gi-wish-comet] .gi-comet-3 { animation: gi-comet-3 6s linear infinite; }
  @keyframes gi-comet-3 { 0% { stop-color: #438cff; } 43% { stop-color: #438cff; } 55% { stop-color: #9c55ff; } 65% { stop-color: #ff5fbd; } 77% { stop-color: #ffb52e; } 92% { stop-color: #ffb52e; } 100% { stop-color: #438cff; } }
  html[data-obs-animate="1"] .obs-page:not([data-light="true"]) [data-gi-wish-comet] .gi-comet-4 { animation: gi-comet-4 6s linear infinite; }
  @keyframes gi-comet-4 { 0% { opacity: .72; } 43% { opacity: .82; } 55% { opacity: .87; } 65% { opacity: 1; } 77% { opacity: 1; } 92% { opacity: .9; } 100% { opacity: .72; } }
  html[data-obs-animate="1"] .obs-page:not([data-light="true"]) [data-gi-wish-comet] .gi-comet-5 { animation: gi-comet-5 6s linear infinite; }
  @keyframes gi-comet-5 { 0% { fill: #91d7ff; } 43% { fill: #91d7ff; } 55% { fill: #d4a0ff; } 65% { fill: #ff9fda; } 77% { fill: #ffe08a; } 92% { fill: #ffe08a; } 100% { fill: #91d7ff; } }
}
`;
function GiWishComet({id,y}) {
  return <svg x={27} y={y-11} width={22} height={22} viewBox="0 0 50 50"
    preserveAspectRatio="xMidYMid meet" overflow="hidden" data-gi-wish-comet="true" pointerEvents="none" aria-hidden="true">
    <style>{GI_WISH_COMET_CSS}</style>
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
const giHeavyInk=(color)=>({stroke:color,strokeWidth:.35,strokeLinejoin:"round",paintOrder:"stroke fill"});
function GiV3Stats({id,t,blocks}) {
  const w=GI_V3.statWidth;
  return blocks.map(({kind,fields,h,y})=>{
    const field=fields[0], rate=fields.find(f=>f.key==="rate");
    const outcome=fields.filter(f=>f.key==="win"||f.key==="lose");
    const rateColor=({neutral:"#e3dcc9",low:t.loss,mid:t.rate,high:"#a8edb8"})[giRateTone(rate?.value)];
    const rateLine=y=><g>
      <Label x={32} y={y} size={12} max={34} data-obs-role="stat-label" data-obs-stat="rate" fill={t.rate} style={giHeavyInk(t.rate)}>RATE</Label>
      <Label counter x={w-32} y={y} size={17} max={52} textAnchor="end" data-stat="rate" fill={rateColor} style={giHeavyInk(rateColor)}>{rate.value}</Label>
    </g>;
    return <g key={`${kind}-${field.key}`} className="obs-summary" transform={`translate(0 ${y})`}>
      <GiStatFrame width={w} {...{h,t,id}} vertical emphasized/>
      {kind==="rate"?rateLine(28):kind==="outcome"?<>
        {outcome.length===2&&<path d={`M${w/2} 12V58`} stroke={t.edge} strokeOpacity=".38"/>}
        {outcome.map((f,i)=>{const x=outcome.length===1?w/2:w/2+(i===0?-28:28), color=f.key==="win"?t.win:t.loss;return <g key={f.key}>
          <Label center x={x} y={23} size={13} max={48} fill={color} style={giHeavyInk(color)} data-obs-role="stat-label" data-obs-stat={f.key}>{f.label}</Label>
          <Label center counter changeFlash x={x} y={52} size={28} max={50} fill={color} style={giHeavyInk(color)} className="compact-stat-value" data-stat={f.key}>{f.value}</Label>
        </g>;})}
        {rate&&<><path d={`M32 61H${w-32}`} stroke={t.edge} strokeOpacity=".30"/>{rateLine(78)}</>}
      </>:kind==="extras"?fields.map((f,i)=><g key={f.key}>
        {f.key==="blas"&&<title>Bắt Lấy Ánh Sáng</title>}
        {i>0&&<path d={`M30 ${8+i*28}H${w-30}`} stroke={t.edge} strokeOpacity=".25"/>}
        <GiExtraIcon field={f} y={22+i*28} t={t} id={id}/>
        <Label x={f.key==="blas"?52:46} y={27+i*28} size={12} max={f.key==="blas"?47:53} fill={t.light} style={giHeavyInk(t.light)} data-obs-role="stat-label" data-obs-stat={f.key}>{f.label}</Label>
        <Label counter x={w-29} y={29+i*28} size={23} max={28} textAnchor="end" fill={t.rate} style={giHeavyInk(t.rate)} className="compact-stat-value" data-stat={f.key}>{f.value}</Label>
      </g>):<Label center x={w/2} y={28} size={15} max={w-52} fill={t.light}>{field.label}</Label>}
    </g>;
  });
}
function GiV3CompactOverlay({game,limited,scores,options,description,connection,id,t,fields,entries}) {
  const g=GI_V3, l=giCompactLayout(fields,entries);
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-connection-state={connection} data-roster-count={limited.length} viewBox={`0 0 ${l.width} ${l.height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {l.blocks.length>0&&<g className="obs-stat-column" transform={`translate(${g.padding} ${l.statsY}) scale(${g.statScale})`}><GiV3Stats {...{id,t}} blocks={l.blocks}/></g>}
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${l.pairX} ${l.pairY})`}>
        {entries.map(({item,gear},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={`translate(${(l.pairW-l.widths[i])/2} ${i*g.pitch*g.pairScale}) scale(${g.pairScale})`}>
          <GiV3Pair {...{id,t,item,gear}} count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/>
        </g>;})}
      </g>}
    </svg>
  </div>;
}

function VerticalCompactOverlay({game,limited,scores,options,description,connection,id,t,Pair,fields,entries}) {
  if(game==="gi") return <GiV3CompactOverlay {...{game,limited,scores,options,description,connection,id,t,fields,entries}}/>;
  const dense=denseColumnLayout(game,fields,entries);
  const layout=game==="gi"?refineGiColumns(dense,fields,entries):dense;
  const {padding,statScale,statWidth,statBlocks,pairW,pitch,pairX,width,height,stackedStats,gearTrim=0}=layout;
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-connection-state={connection} data-roster-count={limited.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {fields.length>0&&<g className="obs-stat-column" transform={`translate(${padding} ${padding}) scale(${statScale})`}>
        {statBlocks.map(({field,y})=><VerticalStatCard key={field.key} {...{game,t,id,field,y}} width={statWidth} stacked={stackedStats}/>)}
      </g>}
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${pairX} ${padding})`}>
        {entries.map(({item,gear,width:entryW},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={`translate(${(pairW-entryW+(gear?gearTrim:0))/2} ${i*pitch})`}>
          <Pair {...{t,id,item,gear}} columnar count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/>
        </g>;})}
      </g>}
    </svg>
  </div>;
}
export default function CompactOverlay({game,limited,standard,scores,resolveEquipment,options,rate,status,connection,description}) {
  const id=`compact-${useId().replace(/[^a-zA-Z0-9_-]/g,"")}`;
  const t=THEMES[game]??THEMES.gi, Pair=PAIRS[game]??GiPair;
  const fields=[];
  if(options.stats) fields.push({key:"win",label:"WIN",value:scores.win??0},{key:"lose",label:"LOSS",value:scores.lose??0},{key:"rate",label:"RATE",value:rate==null?"—":`${rate}%`});
  fields.push(...getVisiblePulls(game, scores));
  if(status&&status!=="LIVE") fields.push({key:"status",label:status});
  const entries=limited.map(item=>{const resolved=options.engines?resolveEquipment(item):null;const gear=resolved?.id?resolved:null;return {item,gear,width:gear?(options.columnar?(COLUMN_PAIR[game]?.width??t.pair):t.pair):SOLO[game]??340};});
  if (options.columnar) return <VerticalCompactOverlay {...{game,limited,scores,options,description,connection,id,t,Pair,fields,entries}}/>;
  // Preserve pairs, balance rows, and keep every visible component inside the viewBox.
  const featured=balancedRows(entries,t.cols);
  const regular=balancedRows(standard.map(item=>({item,width:STANDARD_W})),9);
  const width=Math.min(MAX_W,Math.max(640,fields.length?Math.max(1040,fields.length*150+72):0,...featured.map(r=>rowWidth(r,GAP)+2*PADDING),...regular.map(r=>rowWidth(r,STANDARD_GAP)+2*PADDING)));
  const usable=width-2*PADDING;
  let y=PADDING+(fields.length?HEADER_H+ROW_GAP:0);
  const placed=featured.map(row=>{const scale=Math.min(1,usable/rowWidth(row,GAP));const result={row,y,scale};y+=t.height*scale+ROW_GAP;return result;});
  const standardScale=regular.length?Math.min(1,usable/Math.max(...regular.map(r=>rowWidth(r,STANDARD_GAP)))):1;
  const placedStandard=regular.map(row=>{const result={row,y};y+=(STANDARD_H+ROW_GAP)*standardScale;return result;});
  const height=Math.max(80,y+PADDING-(placed.length||placedStandard.length?ROW_GAP:0));
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact" data-connection-state={connection} data-roster-count={limited.length+standard.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {fields.length>0&&<g transform={`translate(${PADDING} ${PADDING}) scale(${HEADER_SCALE})`}><Header {...{game,t,id,fields}} width={usable/HEADER_SCALE}/></g>}
      {placed.map(({row,y,scale},index)=>{let x=0;return <g key={`limited-${index}`} className="obs-roster-row" transform={`translate(${(width-rowWidth(row,GAP)*scale)/2} ${y}) scale(${scale})`}>{row.map(({item,gear,width:w})=>{const left=x;x+=w+GAP;const key=characterKey(item);return <g key={key} className="compact-pair" transform={`translate(${left} 0)`}><Pair {...{t,id,item,gear}} count={scores[key]??0} copies={gear?scores['eq:'+gear.id]??0:0}/></g>;})}</g>;})}
      {placedStandard.map(({row,y},index)=><g key={`standard-${index}`} className="obs-roster-row" transform={`translate(${(width-rowWidth(row,STANDARD_GAP)*standardScale)/2} ${y}) scale(${standardScale})`}>{row.map(({item},i)=><g key={characterKey(item)} transform={`translate(${i*(STANDARD_W+STANDARD_GAP)} 0)`}><StandardCard {...{game,t,id,item}} count={scores[characterKey(item)]??0}/></g>)}</g>)}
    </svg>
  </div>;
}
