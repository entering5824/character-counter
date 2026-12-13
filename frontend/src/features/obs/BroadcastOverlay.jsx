import { characterKey } from "./obsPresentation.js";
import OverlayHeader, { MultiPulls } from "./OverlayHeader.jsx";
import OverlayCard from "./OverlayCards.jsx";
import { Art, ArtWindow, Frame, Gradients, Label, Star } from "./OverlayParts.jsx";

const layouts = {
  gi:  {bg:"url(#sea)", limited:[56,202,770], standard:[56,433,135,129,3]},
  ww:  {bg:"#171c1f", limited:[50,177,775], standard:[50,429,151,136,2]},
  zzz: {bg:"#1c1c1c", limited:[27,163,797], standard:[27,449,156,124,4]},
  hsr: {bg:"url(#night)", limited:[36,162,787], standard:[36,450,155,124,5]},
};

function Surround({game,w,h}) {
  if(game==="gi")return <g stroke="#bfaa84" fill="none">
    <rect x="2" y="2" width={w-4} height={h-4} strokeWidth="4"/>
    <path d={`M45 15H${w-45}q0 30 30 30V${h-45}q-30 0-30 30H45q0-30-30-30V45q30 0 30-30Z`} strokeWidth="2"/>
    <rect x="23" y="23" width={w-46} height={h-46} opacity=".4"/>
    {[23,w-23].flatMap(x=>[23,h-23].map(y=><Star key={x+"-"+y} x={x} y={y} size={11}/>))}
  </g>;
  if(game==="ww")return <Frame x={10} y={10} w={w-20} h={h-20} color="#474b4d" cut={15} notch/>;
  return null;
}

function Standard({game,dense,standard,scores,w}) {
  const [margin,,baseWidth,baseHeight,pad]=dense?[31,568,135,107,5]:layouts[game].standard;
  const gi=game==="gi",zzz=game==="zzz",warp=game==="hsr";
  const border=gi?"#c9ae87":zzz?"#e4ded0":warp?"#c2ab7f":"#686b6e";
  const gap=(w-2*margin-baseWidth*9)/8*.72;
  const width=(w-2*margin*.72-gap*8)/9;
  const height=baseHeight+9;
  const artW=(baseWidth-2*pad)*1.2;
  const artH=(baseHeight-2*pad)*1.2;
  const badgeH=dense?39:44;
  return <g transform="translate(0 -13)">
    <path d={`M${margin} -12H${w-margin}`} stroke={gi?"#ad9672":warp?"#83714d":"#515151"}/>
    {gi&&<Star x={w/2} y={-12}/>}
    {game==="ww"&&<image href="/obs-art/tacet-stars.svg" x={w-109} y={-22} width={55} height={21} className="obs-wave"/>}
    {standard.map((item,i)=>{
      const key=characterKey(item),count=scores[key]??0;
      const b=Math.max(dense?70:79,39+String(count).length*20);
      const rowSize=Math.min(9,standard.length-9*Math.floor(i/9));
      const x=(w-width)/2+(i%9-(rowSize-1)/2)*(width+gap);
      return <g key={key} className="obs-standard obs-shadow" transform={`translate(${Math.round(x)} ${Math.floor(i/9)*(baseHeight+37)})`}>
        {warp?<><Frame x={1.5} y={1.5} w={width-3} h={height-3} color="#90969e" bg="#2a333d" stroke={2}/>{[0,width].flatMap(x=>[0,height].map(y=><path key={x+"-"+y} transform={`translate(${x} ${y}) scale(${x?-1:1} ${y?-1:1})`} d="M0 14V5L5 0H14Z" fill={border}/>))}</>:<rect x={pad/2} y={pad/2} width={width-pad} height={height-pad} rx={zzz?14:9} fill="#27292b" stroke={border} strokeWidth={zzz?4:2}/>}
        <ArtWindow bounds={[pad,pad,width-2*pad,height-2*pad]} radius={zzz?10:5}>
          <Art item={item} game={game} catalogOnly
            box={[(width-artW)/2,(height-artH)*.4,artW,artH]} fit="xMidYMid meet"/>
        </ArtWindow>
        <g transform={`translate(${(width-b)/2} ${height-badgeH+19})`}>
          {gi?<Frame w={b} h={badgeH} bg={border}/>:<rect width={b} height={badgeH} rx={zzz?15:13} fill="#202122" stroke={zzz?"#ec4c1f":"#b49d70"} strokeWidth={2}/>}
          <Label x={b/2} center y={badgeH*.8} counter size={dense?33:37} max={b-10} fill={gi?"#21201e":zzz?"#e9e3d7":"#dac397"}>{'×'+count}</Label>
        </g>
      </g>;
    })}
  </g>;
}

export default function BroadcastOverlay({game,limited,standard,scores,resolveEquipment,options,rate,connection,status,description}) {
  const layout=layouts[game];
  const dense=limited.length>2;
  const w=dense?1408:1621;
  const cols=dense?Math.min(4,limited.length):2;
  const rows=Math.ceil(limited.length/cols);
  const [left,top,pitch]=dense?[31,141,341]:layout.limited;
  const sy=dense?568+(rows-2)*205+(cols===3?61:0):limited.length?layout.standard[1]:203;
  const bottom=standard.length?sy+(dense?136:608-layout.standard[1])+(Math.ceil(standard.length/9)-1)*((dense?107:layout.standard[3])+37)
    :limited.length?sy-17:180;
  const showPulls=scores.noDoi>0||scores.noBa>0;
  const notice=status==="LIVE"?"":status;
  const compactOffset=!limited.length?128:dense?81:game==="zzz"?88:104;
  // Keep the compact strip clear of the upper frame and raised portraits.
  const offset=options.stats?0:showPulls||notice?compactOffset-48:compactOffset;
  const h=bottom-offset;
  return <div className="obs-page" data-obs-game={game}>
    <svg className="obs-widget" data-game={game} data-connection-state={connection} data-roster-count={standard.length+limited.length}
      viewBox={`0 0 ${w} ${h}`} fill="#eceeef" role="img" aria-label={description}>
      <Gradients/>
      <rect width={w} height={h} fill={dense&&game==="hsr"?"url(#nightSmall)":layout.bg}/>
      <Surround game={game} w={w} h={h}/>
      {options.stats ? (
        <g transform={`scale(${w/1621})`}>
          <OverlayHeader language={options.language} game={game} scores={scores} rate={rate} notice={notice}/>
        </g>
      ) : (
        <>
          {showPulls&&<MultiPulls language={options.language} game={game} scores={scores} x={w/2-235} y={58} compact/>}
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
          const x=limited.length===1?left+pitch/2:(w-cols*cardWidth*scale-(cols-1)*gap)/2+(i%cols)*(cardWidth*scale+gap);
          const y=top+Math.floor(i/cols)*204;
          return <g key={key} className="obs-limited obs-shadow" transform={`translate(${x} ${y}) scale(${scale})`}>
            <OverlayCard column={i%cols} {...{game,dense,item,gear}} count={scores[key]??0} copies={scores["eq:"+gear?.id]??0}/>
          </g>;
        })}
        {standard.length>0&&<g transform={`translate(0 ${sy})`}><Standard {...{game,dense,standard,scores,w}}/></g>}
      </g>
    </svg>
  </div>;
}
