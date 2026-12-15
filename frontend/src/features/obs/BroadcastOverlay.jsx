import { useSyncExternalStore } from "react";
import CardPulse from "./CardPulse.jsx";
import PullEffects from "./PullEffects.jsx";
import { Backdrop, Corners } from "./OverlayDetail.jsx";
import { characterKey } from "./obsPresentation.js";
import OverlayHeader, { MultiPulls } from "./OverlayHeader.jsx";
import { getVisiblePulls, multiPullWidth } from "./obsPulls.js";
import OverlayCard from "./OverlayCards.jsx";
import { HologramDefs, PortraitWindow, Stardust } from "./OverlayMotion.jsx";
import { Art, ArtWindow, Frame, Gradients, Label, Star } from "./OverlayParts.jsx";

const layouts = {
  gi:  {bg:"url(#sea)", limited:[56,202,770], standard:[56,433,135,129,3]},
  ww:  {bg:"url(#velvet)", limited:[50,177,775], standard:[50,429,151,136,2]},
  zzz: {bg:"#1b1816", limited:[27,163,797], standard:[27,449,156,124,4]},
  hsr: {bg:"url(#night)", limited:[36,162,787], standard:[36,450,155,124,5]},
};

// Hand-lettered Entering5824, independent of the fonts installed on the OBS host.
function Signature({game,w,h,roomy,dense}) {
  const ink={gi:"#ffe4a6",hsr:"#bfeaff",zzz:"#ffab68",ww:"#d5f7eb"};
  const scale=roomy ? .86 : dense ? .39 : .61;
  const right=roomy?36:game==="hsr"?154:game==="zzz"?28:55;
  const bottom=roomy?52:game==="gi"?5:2;
  return <g className="obs-signature" aria-label="Entering5824" pointerEvents="none"
    transform={`translate(${w-right} ${h-bottom}) scale(${scale}) translate(-173 -32) skewX(-15)`}
    stroke={ink[game]} opacity=".28" strokeWidth="2.25" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 7C32 -4 2 3 8 11Q10 14 19 12C-5 14 4 34 27 16
      M27 13L26 22Q37 4 35 17Q33 26 43 15
      M46 4Q37 34 53 16M39 11L54 9
      M52 18C67 11 54 8 52 17Q51 27 66 15
      M66 13L65 22Q69 10 73 13Q74 17 81 13
      M81 13Q77 29 91 14M82 7L82.5 6
      M91 13L90 22Q101 4 99 17Q97 26 107 15
      M116 14C112 8 102 20 108 22Q111 23 117 13C117 34 101 35 108 27L124 17"/>
    <path d="M139 5L128 6L126 13C141 8 137 25 124 21
      M146 13C134 6 153 0 150 8C148 13 137 15 140 20C144 26 156 19 146 13
      M154 9C159 -1 171 6 154 20L165 20
      M173 5L166 16H178M175 9L174 22"/>
    <path d="M19 28Q52 23 98 25M122 27Q147 24 179 26" strokeWidth="1.3"/>
  </g>;
}

function Surround({game,w,h,roomy,dense}) {
  // Leave a break in the inner border when the signature sits below a full row.
  if(!roomy && (game==="gi"||game==="ww")) {
    return <>
      <defs><clipPath id="obs-signed-frame">
        <path clipRule="evenodd" d={`M0 0H${w}V${h}H0Z M${w-49} ${h-4}v-22h-${dense?82:122}v22Z`}/>
      </clipPath></defs>
      <g clipPath="url(#obs-signed-frame)"><FrameBorder {...{game,w,h}}/></g>
    </>;
  }
  return <FrameBorder {...{game,w,h}}/>;
}

function FrameBorder({game,w,h}) {
  if(game==="gi")return <g stroke="#ffda81" fill="none">
    <rect x="2" y="2" width={w-4} height={h-4} strokeWidth="4"/>
    <path d={`M45 15H${w-45}q0 30 30 30V${h-45}q-30 0-30 30H45q0-30-30-30V45q30 0 30-30Z`} strokeWidth="2"/>
    <rect x="23" y="23" width={w-46} height={h-46} opacity=".4"/>
    {[23,w-23].flatMap(x=>[23,h-23].map(y=><Star key={x+"-"+y} x={x} y={y} size={15} fill="#fff3b5"/>))}
  </g>;
  if(game==="ww")return <Frame x={10} y={10} w={w-20} h={h-20} color="#87ccbc" cut={22} stroke={3}/>;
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
  const badgeH=dense?39:gi?49:44;
  return <g transform="translate(0 -13)">
    <path d={`M${margin} -12H${w-margin}`} stroke={border}/>
    {gi&&<Star x={w/2} y={-12}/>}
    {game==="ww"&&<image href="/obs-art/tacet-stars.svg" x={w-109} y={-22} width={55} height={21} className="obs-wave"/>}
    {standard.map((item,i)=>{
      const key=characterKey(item),count=scores[key]??0;
      const b=Math.min(width-6,Math.max(dense?70:gi?86:79,39+String(count).length*20));
      const rowSize=Math.min(9,standard.length-9*Math.floor(i/9));
      const x=(w-width)/2+(i%9-(rowSize-1)/2)*(width+gap);
      return <g key={key} className="obs-standard obs-shadow" style={{"--phase":-(i+1)*.73+"s"}} transform={`translate(${Math.round(x)} ${Math.floor(i/9)*(baseHeight+37)})`}>
        <rect x={pad/2} y={pad/2} width={width-pad} height={height-pad} rx={zzz?14:gi?12:5} fill="#151622" stroke={border} strokeWidth={gi?5:3}/>
        <g className={count > 0 ? "obs-owned" : "obs-unowned"}>
        <PortraitWindow game={game} bounds={[pad,pad,width-2*pad,height-2*pad]} radius={zzz?10:5}>
          <Art item={item} game={game} catalogOnly={Boolean(item.image)}
            box={[(width-artW)/2,(height-artH)*.4,artW,artH]} fit="xMidYMid meet"/>
        </PortraitWindow>
        </g>
        {motion && <CardPulse game={game} value={scores[key]??0} bounds={[pad,pad,width-2*pad,height-2*pad]}/>}
        <Corners game={game} w={width} h={height} scale={zzz?.35:.52} signal={zzz}/>
        <g transform={`translate(${(width-b)/2} ${height-badgeH+19})`}>
          {gi?<Frame w={b} h={badgeH} bg="url(#ivory)" color={border}/>:<rect width={b} height={badgeH} rx={zzz?15:13} fill={warp?"#251945":zzz?"url(#ember)":"#072628"} stroke={border} strokeWidth={2}/>}
          <Label x={b/2} center y={badgeH*.8} counter size={dense?33:gi?42:37} max={b-10} fill={gi?"#21201e":zzz?"#e9e3d7":warp?"#efeaff":"#c4ffed"}>{'×'+count}</Label>
        </g>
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

export default function BroadcastOverlay({game,limited,standard,scores,resolveEquipment,options,rate,connection,status,description}) {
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
  const bottom=standard.length?sy+(dense?136:608-layout.standard[1])+(Math.ceil(standard.length/9)-1)*((dense?107:layout.standard[3])+37)
    :limited.length?sy-17:180;
  const pullCount=getVisiblePulls(game,scores).length;
  const showPulls=pullCount>0;
  const notice=status==="LIVE"?"":status;
  const compactOffset=!limited.length?128:dense?81:game==="zzz"?88:104;
  // Keep the compact strip clear of the upper frame and raised portraits.
  const offset=options.stats?0:showPulls||notice?compactOffset-48:compactOffset;
  const h=bottom-offset;
  const lastRow=standard.length?(standard.length-1)%9+1:limited.length?(limited.length-1)%cols+1:0;
  const roomy=standard.length?lastRow<=7:lastRow<cols&&h>100;
  return <div className="obs-page" data-obs-game={game} data-light={options.light}>
    <svg className="obs-widget" data-game={game} data-connection-state={connection} data-roster-count={standard.length+limited.length}
      viewBox={`0 0 ${w} ${h}`} fill="#eceeef" role="img" aria-label={description}>
      <Gradients/>
      {game==="hsr"&&<HologramDefs/>}
      <rect width={w} height={h} fill={dense&&game==="hsr"?"url(#nightSmall)":layout.bg}/>
      <ArtWindow bounds={[0,0,w,h]}>
        <Backdrop game={game} w={w} h={h}/>
        {game==="gi"&&<Stardust w={w} h={h} particles={42}/>}
      </ArtWindow>
      <Surround {...{game,w,h,roomy,dense}}/>
      {options.stats ? (
        <g transform={`scale(${w/1621})`}>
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
            {motion && <CardPulse game={game} dense={dense} value={scores[key]??0}/>}
            {motion && gear && <CardPulse key={gear.id} game={game} dense={dense} equipment value={scores["eq:"+gear.id]??0}/>}
          </g>;
        })}
        {standard.length>0&&<g transform={`translate(0 ${sy})`}><Standard {...{game,dense,standard,scores,w,motion}}/></g>}
      </g>
      <Signature {...{game,w,h,roomy,dense}}/>
      {enabled &&
        <PullEffects key={game} {...{game,w,h,scores}} light={options.light}/>}
    </svg>
  </div>;
}
