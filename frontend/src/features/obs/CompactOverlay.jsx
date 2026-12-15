import { useId } from "react";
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
function GiStatFrame({width,h,t,id,vertical=false}) {
  const x=vertical?18:8, cutSize=vertical?10:22;
  const frame={x,y:2,width:width-2*x,height:h-4,cut:cutSize};
  const inset=vertical?5:8, dx=vertical?8:14, dy=vertical?11:23;
  const metal=url(id,"gold");
  return <g pointerEvents="none" data-gi-frame="stats" strokeLinejoin="round">
    <path d={bevelFramePath(frame)} fill={t.dark} stroke={metal} strokeWidth={vertical?2:3} vectorEffect="non-scaling-stroke"/>
    <path d={bevelFramePath(frame,inset)} fill="none" stroke={t.edge} strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    {[x,width-x].map(side=><g key={side} transform={`translate(${side} ${h/2})`}>
      <path d={`M0 ${-dy}L${dx} 0 0 ${dy} ${-dx} 0Z`} fill="#20345e" stroke={metal} strokeWidth={vertical?1:1.5} vectorEffect="non-scaling-stroke"/>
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
function Badge({game,id,t,x,y,w=76,h=54,count,equipment=false,standard=false,columnar=false}) {
  const gi=game==="gi", z=game==="zzz", ww=game==="ww", hsr=game==="hsr";
  const fill=gi?url(id,"ivory"):z?(standard?"#2b211d":url(id,"orange")):ww&&!standard?url(id,equipment?"silver":"gold"):hsr&&!standard?(equipment?"#202631":"#4c3925"):t.dark;
  const ink=gi?(standard?"#201c17":"#a98136"):ww&&!standard?"#202326":hsr&&!standard?(equipment?"#dfe3e7":"#ffe7a4"):"#fff1da";
  const stroke=gi||(!standard&&hsr&&!equipment)?url(id,"gold"):equipment&&(hsr||ww)?"#c2c8ce":t.edge;
  const refined=gi&&!standard&&columnar;
  return <g transform={`translate(${x} ${y})`} className="compact-badge">
    {refined?<>
      <circle cx={w/2} cy={h/2} r={h/2} fill={fill} stroke="#d5b56b" strokeWidth="2"/>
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
    <Label center counter x={w/2} y={refined?h*.70:h*.73} size={refined?h*.62:h*.67} max={refined?h*.72:gi&&!standard?h*.78:w-15} fill={refined?"#9d7a2a":ink} font={refined||z?t.font:undefined} weight={refined?500:700} style={refined?{fontFamily:t.font,fontWeight:500}:undefined}>{standard||z?`×${count}`:count}</Label>
  </g>;
}
// A compact pair has a 144px portrait, a smaller equipment tile, and
// overlapping counters. Decorative panels never reserve a separate counter column.
function GiPair({t,id,item,gear,count,copies,columnar=false}) {
  const geometry={cx:72,cy:72,radius:66,bottom:columnar?GI_BOTTOM:132,corner:GI_BOTTOM_RADIUS};
  const makeArch=columnar?roundedArchPath:archPath;
  const arch=makeArch(geometry), inner=makeArch(geometry,4);
  const frame=giEquipmentFrame(columnar);
  const frameDetails=<><rect {...frame.inner} rx="4" fill="none" stroke={t.edge} strokeWidth=".9" opacity=".75" vectorEffect="non-scaling-stroke"/><GiEquipmentCorners t={t} frame={frame.outer}/></>;
  return <>
    <g className="obs-limited">
      <path d={arch} fill={url(id,"panel")} stroke={url(id,"gold")} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <ArtIn game="gi" item={item} x={6} y={6} w={132} h={geometry.bottom-6} outline={inner}/>
      <path d={inner} fill="none" stroke="#e3e8d2" strokeWidth=".9" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      <GiShoulders arch={geometry} t={t} columnar={columnar}/>
      <Star x={72} y={7} size={9} fill={t.light}/>
      <Badge game="gi" {...{id,t,count,columnar}} x={columnar?95:97} y={99} w={44} h={44}/>
    </g>
    {gear&&<g data-equipment={gear.id} transform={`translate(${151-(columnar?COLUMN_PAIR.gi.gearShift:0)} 24)`}>
      <rect {...frame.outer} rx="8" fill={url(id,"panel")} stroke={t.edge} strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>
      <g transform={`translate(50 55)${columnar?" scale(.86)":""}`} stroke="#b9d6ee" fill="none" opacity=".28"><circle r="35"/><circle r="29"/><path d="M0-43Q6-6 43 0Q6 6 0 43Q-6 6-43 0Q-6-6 0-43Z"/></g>
      {columnar&&frameDetails}
      <ArtWindow bounds={[5,5,90,101]} radius={4}>
        <Art game="gi" item={gear} box={[4,3,92,103]} fit="xMidYMid meet"/>
      </ArtWindow>
      {!columnar&&frameDetails}
      <Badge game="gi" {...{id,t,columnar}} x={columnar?52:56} y={75} w={44} h={44} count={copies} equipment/>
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
function VerticalStatCard({game,t,id,field,width,y}) {
  const z = game === "zzz", gi = game === "gi", hsr = game === "hsr", ww = game === "ww";
  const status = field.key === "status";
  const extra = !["win","lose","rate","status"].includes(field.key);
  const h = status ? 58 : (z ? 74 : 78);
  const color = field.key === "win" ? t.win : field.key === "lose" ? "#ffadb9" : field.key === "rate" || (ww && extra) ? t.rate : t.light;
  return <g transform={`translate(0 ${y})`} className="obs-summary">
    {gi ? <GiStatFrame {...{width,h,t,id}} vertical/> :
      z ? <><path d={cut(width,h,14)} fill={status?url(id,"metal"):extra?url(id,"ivory"):field.key==="lose"?"#60282e":url(id,"orange")} stroke={status?"#8d8780":extra?"#af9b7c":field.key==="lose"?"#e16a62":"#ffbf62"} strokeWidth="2.4"/><path d={cut(width-10,h-10,9)} transform="translate(5 5)" fill={status?"#141313":url(id,"dots")} stroke={field.key==="lose"?"#a54c4b":"#111"} strokeWidth="1.2"/>{!status && !extra && <path d={`M8 6H${width*.42}L${width*.28} ${h-6}H8Z`} fill={field.key==="lose"?"#92272d":"#f54f18"} opacity=".45"/>}</> :
      hsr ? <><path d={`M0 16L18 0H${width}V${h-16}L${width-18} ${h}H0Z`} fill={t.dark} stroke={t.edge} strokeWidth="2.6"/><path d={`M8 23L24 8H${width*.72}l12 10H${width-8}M${width-8} ${h-24}L${width-24} ${h-8}H${width*.28}l-12 -10H8`} stroke="#7364ae" fill="none" strokeWidth="1.2"/><path d={`M0 20L22 2H${width*.22}M${width} ${h-20}L${width-22} ${h-2}H${width*.78}`} stroke={t.light} fill="none" strokeWidth="2.6"/></> :
      <><path d={`M18 1H${width-1}L${width-18} ${h-1}H1Z`} fill={t.dark} stroke={t.edge} strokeWidth="2.6"/><path d={`M24 8H${width*.36}M${width*.68} ${h-8}H${width-22}`} stroke={t.light} strokeWidth="2"/><path d={`M18 9l-3 11M14 28l-3 11M10 47l-3 11`} stroke="#ffe7a8" strokeWidth="3"/></>}
    {status ? <Label center x={width/2} y={h*.62} size={24} max={width-24} fill={gi||hsr||ww ? t.light : "#efe7d6"}>{field.label}</Label> : <>
      <Label data-obs-role="stat-label" data-obs-stat={field.key} x={36} y={h*.58} size={extra?18:21} max={width*.35} font={t.font} fill={z&&extra?"#1a1918":color}>{field.label}</Label>
      <Label counter data-stat={field.key} className="compact-stat-value" x={width-(gi&&field.key==="rate"?44:36)} y={h*.70} size={extra?42:48} textAnchor="end" max={width*.35} font={z?t.font:undefined} weight={700} fill={z?(extra||field.key!=="lose"?"#151413":"#f8edda"):color}>{field.value}</Label>
    </>}
  </g>;
}

function VerticalCompactOverlay({game,limited,scores,options,description,connection,id,t,Pair,fields,entries}) {
  const {padding,statScale,statWidth,statBlocks,pairW,pitch,pairX,width,height}=columnLayout(game,fields,entries);
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game={game} data-layout="compact-columns" data-connection-state={connection} data-roster-count={limited.length} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={description} preserveAspectRatio="xMidYMid meet">
      <Defs id={id} t={t}/>
      {fields.length>0&&<g className="obs-stat-column" transform={`translate(${padding} ${padding}) scale(${statScale})`}>
        {statBlocks.map(({field,y})=><VerticalStatCard key={field.key} {...{game,t,id,field,y}} width={statWidth}/>)}
      </g>}
      {entries.length>0&&<g className="obs-limited-column" transform={`translate(${pairX} ${padding})`}>
        {entries.map(({item,gear,width:entryW},i)=>{const key=characterKey(item);return <g key={key} className="compact-pair obs-roster-row" transform={`translate(${(pairW-entryW)/2} ${i*pitch})`}>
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
