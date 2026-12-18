import { giLuckTier } from "./giLuck.js";
import "./obs-css/gi-luck.css";
import HydroCharacterCard from "./HydroCharacterCard.jsx";
import { GI_PORTRAIT_RATIO } from "./giPortraitGeometry.js";
import GiFullBadge from "./GiFullBadge.jsx";
import AwakenedMaterials from "./AwakenedMaterials.jsx";
import { memo, useSyncExternalStore } from "react";
import CardPulse from "./CardPulse.jsx";
import PullEffects from "./PullEffects.jsx";
import { Backdrop, Corners } from "./OverlayDetail.jsx";
import { characterKey } from "./obsPresentation.js";
import OverlayHeader, { MultiPulls } from "./OverlayHeader.jsx";
import { getVisiblePulls, multiPullWidth } from "./obsPulls.js";
import OverlayCard from "./OverlayCards.jsx";
import OverlaySignature from "./OverlaySignature.jsx";
import { HologramDefs, PortraitWindow, Stardust } from "./OverlayMotion.jsx";
import { Art, ArtWindow, Frame, Gradients, Label, Star } from "./OverlayParts.jsx";

const layouts = {
  gi:  {bg:"url(#sea)", limited:[56,202,770], standard:[56,433,135,129,3]},
  ww:  {bg:"url(#velvet)", limited:[50,177,775], standard:[50,429,151,136,2]},
  zzz: {bg:"#1b1816", limited:[27,163,797], standard:[27,449,156,124,4]},
  hsr: {bg:"url(#night)", limited:[36,162,787], standard:[36,450,155,124,5]},
};

function FrameBorder({game,w,h}) {
  if(game==="gi")return <g fill="none" strokeLinejoin="round" pointerEvents="none" data-gi-card-border="">
    <rect x="8" y="8" width={w-16} height={h-16} rx="28" stroke="#94652e" strokeWidth="7"/>
    <rect data-awakened-edge="" x="11" y="11" width={w-22} height={h-22} rx="25" stroke="#f8dfa2" strokeWidth="3"/>
    <rect className="gi-luck-panel-rim" x="11" y="11" width={w-22} height={h-22} rx="25" strokeWidth="4.5"/>
    <rect className="gi-luck-panel-entry" x="11" y="11" width={w-22} height={h-22} rx="25" pathLength="100" strokeWidth="7"/>
    <rect x="21" y="21" width={w-42} height={h-42} rx="19" stroke="#fff3c5" strokeWidth="1.5" opacity=".8"/>
  </g>;
  if(game==="ww")return <Frame awakenedEdge x={10} y={10} w={w-20} h={h-20} color="#87ccbc" cut={22} stroke={3}/>;
  return null;
}

function Standard({game,dense,standard,scores,w,motion}) {
  const [margin,,baseWidth,baseHeight,pad]=dense?[31,568,135,107,5]:layouts[game].standard;
  const gi=game==="gi",zzz=game==="zzz",warp=game==="hsr";
  const border=gi?"#ffdb79":zzz?"#ff721f":warp?"#ae9dff":"#86cbbb";
  const gap=dense?12:gi?18:16;
  const width=Math.min(baseWidth+10,(w-2*margin-gap*8)/9);
  const height=baseHeight+9;
  const artW=(baseWidth-2*pad)*1.2;
  const artH=(baseHeight-2*pad)*1.2;
  const badgeH=dense?36:gi?43:40;
  return <g transform="translate(0 -13)">
    <path d={`M${margin} -12H${w-margin}`} stroke={border}/>
    {gi&&<Star x={w/2} y={-12}/>}
    {game==="ww"&&<image href="/obs-art/tacet-stars.svg" x={w-109} y={-22} width={55} height={21} className="obs-wave"/>}
    {standard.map((item,i)=>{
      const key=characterKey(item),count=scores[key]??0;
      const b=gi?(dense?70:86):Math.min(width-6,Math.max(dense?70:79,39+String(count).length*20));
      const rowSize=Math.min(9,standard.length-9*Math.floor(i/9));
      const x=(w-width)/2+(i%9-(rowSize-1)/2)*(width+gap);
      return <g key={key} className="obs-standard obs-shadow" data-gi-standard={gi?(count>0?"owned":"empty"):undefined}
        style={{"--phase":-(i+1)*.73+"s"}} transform={`translate(${Math.round(x)} ${Math.floor(i/9)*(baseHeight+37)})`}>
        {gi?<HydroCharacterCard tier="standard" x={(width-height*GI_PORTRAIT_RATIO)/2} {...{width,height,item}} owned={count>0} widePortrait/>:<>
          <rect data-awakened-face="" x={pad/2} y={pad/2} width={width-pad} height={height-pad} rx={zzz?14:5} fill="#151622" stroke={border} strokeWidth={3}/>
          <g className={count > 0 ? "obs-owned" : "obs-unowned"}>
          <PortraitWindow game={game} bounds={[pad,pad,width-2*pad,height-2*pad]} radius={zzz?10:5}>
            <Art item={item} game={game} catalogOnly={Boolean(item.image)}
              box={[(width-artW)/2,(height-artH)*.4,artW,artH]} fit="xMidYMid meet"/>
          </PortraitWindow>
          </g>
        </>}
        {motion && <CardPulse game={game} value={count} outline={gi} bounds={[pad,pad,width-2*pad,height-2*pad]}/>}
        {!gi&&<Corners game={game} w={width} h={height} scale={zzz?.35:.52} signal={zzz}/>}
        {gi?<GiFullBadge x={width/2} y={height-2} width={Math.min(width-8,dense?100:118)} height={dense?46:54} count={count} standard/>:
          <g transform={`translate(${(width-b)/2} ${height-badgeH+19})`}>
            <rect width={b} height={badgeH} rx={zzz?15:13} fill={warp?"#251945":zzz?"url(#ember)":"#072628"} stroke={border} strokeWidth={2}/>
            <Label x={b/2} center y={badgeH*.74} counter size={dense?26:29} max={b-10} fill={zzz?"#e9e3d7":warp?"#efeaff":"#c4ffed"}>{'×'+count}</Label>
          </g>}
      </g>;
    })}
  </g>;
}

function watchMotion(notify) {
  const query=window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change",notify);
  return ()=>query.removeEventListener("change",notify);
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function BroadcastOverlay({game,limited,standard,scores,resolveEquipment,options,rate,rateEffect,connection,status,description}) {
  const layout=layouts[game];
  const reduced=useSyncExternalStore(watchMotion,reducedMotion);
  const enabled=options.animateEffects && !reduced && connection==="live";
  const motion=enabled && !options.light;
  const dense=limited.length>2;
  const w=dense?1408:1621;
  const cols=dense?Math.min(4,limited.length):2;
  const rows=Math.ceil(limited.length/cols);
  const [,top,pitch]=dense?[31,141,341]:layout.limited;
  const sy=dense?568+(rows-2)*205+(cols===3?61:0):limited.length?layout.standard[1]:203;
  const bottom=standard.length?sy+(dense?(game==="gi"?154:136):608-layout.standard[1])+(Math.ceil(standard.length/9)-1)*((dense?107:layout.standard[3])+37)
    :limited.length?sy-17:180;
  const pullCount=getVisiblePulls(game,scores).length;
  const showPulls=pullCount>0;
  const notice=status==="LIVE"?"":status;
  const compactOffset=!limited.length?128:dense?81:game==="zzz"?88:104;
  // Keep the compact strip clear of the upper frame and raised portraits.
  const offset=options.stats?0:showPulls||notice?compactOffset-48:compactOffset;
  const h=bottom-offset+(game==="gi"&&standard.length?(standard.length>7?34:12):0);
  const lastRow=standard.length?(standard.length-1)%9+1:limited.length?(limited.length-1)%cols+1:0;
  const roomy=standard.length?lastRow<=7:lastRow<cols&&h>100;
  return <div className="obs-page" data-obs-game={game} data-light={options.light}>
    <svg className="obs-widget" data-game={game} data-gi-broadcast={game==="gi"?true:undefined}
      data-gi-luck={game==="gi" && rateEffect ? giLuckTier(rate) : undefined} data-high-luck={rateEffect ? true : undefined} data-connection-state={connection} data-roster-count={standard.length+limited.length}
      viewBox={`0 0 ${w} ${h}`} fill="#eceeef" role="img" aria-label={description}>
      <Gradients/>
      {rateEffect&&<AwakenedMaterials game={game}/>}
      {game==="hsr"&&<HologramDefs/>}
      <rect data-awakened-stage="" width={w} height={h} fill={dense&&game==="hsr"?"url(#nightSmall)":layout.bg}/>
      <ArtWindow bounds={[0,0,w,h]}>
        <Backdrop game={game} w={w} h={h}/>
        {game==="gi"&&<g data-awakened-backdrop=""><Stardust w={w} h={h} particles={42}/></g>}
      </ArtWindow>
      <FrameBorder {...{game,w,h}}/>
      {options.stats ? (
        <g data-obs-stat-panel="" transform={`scale(${w/1621})`}>
          <OverlayHeader game={game} scores={scores} rate={rate} notice={notice} motion={motion}/>
        </g>
      ) : (
        <>
          {showPulls&&<MultiPulls game={game} scores={scores} x={(w-multiPullWidth(pullCount))/2} y={58} compact/>}
          {notice&&<Label x={showPulls?180:w/2} center y={67} size={28} max={220} fill="#ebc67a">{notice}</Label>}
        </>
      )}
      <g transform={`translate(0 ${-offset})`}>
        {limited.map((item,i)=>{
          const equipment=options.engines&&resolveEquipment(item);
          const gear=equipment?.id?equipment:null;
          const key=characterKey(item);
          const scale=dense&&cols===3?1.33:1;
          const cardWidth=dense?322:{gi:739,ww:746,zzz:770,hsr:762}[game];
          const gap=(pitch-cardWidth)*.72;
          const rowSize=Math.min(cols,limited.length-Math.floor(i/cols)*cols);
          const x=(w-rowSize*cardWidth*scale-(rowSize-1)*gap)/2+(i%cols)*(cardWidth*scale+gap);
          const y=top+Math.floor(i/cols)*204;
          return <g key={key} className="obs-limited obs-shadow" style={{"--phase":-i*1.61+"s"}} transform={`translate(${x} ${y}) scale(${scale})`}>
            <OverlayCard column={i%cols} {...{game,dense,item,gear}} count={scores[key]??0} copies={scores["eq:"+gear?.id]??0}/>
            {motion && <CardPulse game={game} dense={dense} outline={game==="gi"} value={scores[key]??0}
              bounds={game==="gi"?[0,0,cardWidth,178]:undefined}/>}
            {motion && gear && <CardPulse key={gear.id} game={game} dense={dense} equipment value={scores["eq:"+gear.id]??0}
              bounds={game==="gi"&&dense?[210,49,104,94]:undefined}/>}
          </g>;
        })}
        {standard.length>0&&<g transform={`translate(0 ${sy})`}><Standard {...{game,dense,standard,scores,w,motion}}/></g>}
      </g>
      <OverlaySignature {...{game,w,h,roomy,dense}}/>
      {enabled &&
        <PullEffects key={game} {...{game,w,h,scores}} light={options.light}/>}
    </svg>
  </div>;
}

export default memo(BroadcastOverlay);
