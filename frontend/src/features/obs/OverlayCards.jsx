import HydroCharacterCard from "./HydroCharacterCard.jsx";
import { Corners } from "./OverlayDetail.jsx";
import { PortraitWindow } from "./OverlayMotion.jsx";
import { Art, Frame, Label, Star } from "./OverlayParts.jsx";
import { bevelFramePath } from "./giFrameGeometry.js";
import { GI_INLAY_COLORS } from "./giInlay.js";
import GiFullBadge from "./GiFullBadge.jsx";

const gold = "url(#champagne)";
const silver = "#c6cbd2";

function GiLimitedFrame({width,height,hot}) {
  const frame={x:1,y:1,width:width-2,height:height-2,cut:14};
  return <g aria-hidden="true" strokeLinejoin="round" data-gi-card-border="">
    <path data-awakened-rim="" d={bevelFramePath(frame)} fill="url(#brass)" stroke="#76522e" strokeWidth="1.5"/>
    <path d={bevelFramePath(frame,3)} fill={GI_INLAY_COLORS.face}/>
    <path data-awakened-face="" d={bevelFramePath(frame,5)} fill={hot?"url(#pyro)":"url(#hydro)"} fillOpacity=".56"
      stroke="#e4c58b" strokeOpacity=".65"/>
    <g data-gi-celestial-mark="">
      <Star x={width-14} y={14} size={6} fill="#e8cc96"/>
      <Star x={14} y={height-14} size={5} fill="#c2dff3"/>
    </g>
  </g>;
}

function Wish({item,gear,count,copies}) {
  const hot=item.slug==="arlecchino";
  return <g fill="#ede8df">
    <GiLimitedFrame width={739} height={178} hot={hot}/>
    <g transform="translate(615 90)" fill="none" stroke="#c1eaff" opacity=".23">
      <circle r="83"/><circle r="75"/><path d="M0-100Q15-15 107 0Q15 15 0 100Q-15 15-107 0Q-15-15 0-100Z" strokeWidth="4"/>
    </g>
    <HydroCharacterCard x={-6} y={-54} height={270} {...{item,count}} widePortrait/>
    {gear&&<HydroCharacterCard tier="weapon" x={476} y={-51} width={277} height={245} item={gear}/>}
    <Label x={gear?385:495} center y={55} size={55} data-obs-role="character-name" max={gear?218:426}>{item.name.toUpperCase()}</Label>
    <path d={gear?"M274 63H487":"M274 63H710"} stroke="#917e64"/><Star x={277} y={63}/>
    <GiFullBadge x={gear?335:490} y={119} width={gear?110:180} height={86} count={count}/>
    {gear&&<GiFullBadge x={445} y={119} width={90} height={70} count={copies} weapon/>}
  </g>;
}

function Resonator({item,gear,count,copies,column}) {
  const first=item.slug==="shorekeeper";
  const mask="M5 -12H290L233 194H5Z";
  return <g fill="#e2e0db">
    <rect data-awakened-face="" y="-14" width="746" height="212" rx="11" fill={column?"url(#wine)":"url(#velvet)"} stroke="#86bead" strokeWidth="3"/>
    <path d={mask} fill={first?"#847246":"#753f40"}/>
    <PortraitWindow game="ww" bounds={[5,-12,285,206]} outline={mask}>
      <Art game="ww" item={item} box={first?[-77,-47,429,284]:[-62,-36,427,277]} fallbackBox={[-38,-58,362,281]}/>
    </PortraitWindow>
    <path data-awakened-seam="" data-awakened-edge="" d="M290 -12L233 194M638 -12l10 9h80" stroke="#91d8c1" fill="none" strokeWidth="2"/>
    <Label x={300} y={37} size={37} max={430}>{first?"THE SHOREKEEPER":item.name.toUpperCase()}</Label>
    {(gear?[count,copies]:[count]).map((n,i)=><g key={i} transform={`translate(${i?368:260} 71)`}>
      <path data-awakened-dial="" d="M0 94L24 7Q26 0 35 0H117L90 94Z" fill={i?"url(#silver)":"url(#gold)"} stroke={i?"#ddd":"#ffe1a1"} strokeWidth="2"/>
      <path d="M5 90L28 5H111L87 90Z" stroke="#fff3cf" opacity=".65" fill="none"/>
      <Label x={58} center y={i?68:70} counter size={i?58:63} max={76} fill="#222427">{n}</Label>
    </g>)}
    {gear&&<>
      <rect data-awakened-face="" x="491" y="49" width="243" height="140" rx="7" fill="#011918a6" stroke="#477f79" strokeWidth="2"/>
      <Art game="ww" item={gear} box={first?[493,72,239,102]:[493,58,239,130]} fallbackBox={[493,50,239,139]}/>
    </>}
  </g>;
}

function Agent({item,gear,count,copies}) {
  const portraitOutline="M4 57L58 4H244L291 117L244 232H17L4 217Z";
  const name=({miyabi:"HOSHIMI MIYABI",ellen:"ELLEN JOE"})[item.slug]||item.name.toUpperCase();
  return <g fontFamily="Impact, sans-serif" fill="#080807">
    <rect data-awakened-face="" width="770" height="236" rx="18" fill="url(#ivory)" stroke="#fff5db" strokeWidth="3"/>
    <rect width="770" height="236" rx="18" fill="url(#screenDots)"/>
    <path d="M4 25Q4 4 20 4H260L300 117L260 232H19Q4 232 4 214Z" fill="#fb521d"/>
    <path d={portraitOutline} fill="#201e1d"/>
    <path d="M9 73L78 7H110L9 149Z" fill="#2b2927"/>
    <PortraitWindow game="zzz" bounds={[4,4,287,228]} outline={portraitOutline}>
      <Art game="zzz" item={item} box={item.slug==="miyabi"?[-32,-32,371,387]:[-28,-17,369,329]} fallbackBox={[-24,-49,315,320]}/>
    </PortraitWindow>
    <path d={portraitOutline} fill="none" stroke="#ebe5d7" strokeWidth="6"/>
    <Label data-awakened-name="" x={gear?414:516} center y={66} size={46} max={gear?230:410} weight={400}>{name}</Label>
    <rect data-awakened-face="" x="304" y="87" width={gear?229:218} height="123" rx="11" fill="#d6cebc"/>
    <path data-awakened-dial="" d={gear?"M304 98Q304 87 315 87H438L407 210H315Q304 210 304 199Z":"M304 98Q304 87 315 87H522V210H315Q304 210 304 199Z"} fill="url(#flame)" stroke="#ffcb6a" strokeWidth="3" className="obs-fire"/>
    <Label x={gear?362:413} center y={188} size={97} weight={400} counter max={104}>{'×'+count}</Label>
    {gear&&<>
      <Label data-awakened-name="" x={475} center y={181} size={81} weight={400} counter max={90} fill={copies?"#201f1e":"#635e55"}>{'×'+copies}</Label>
      <rect data-awakened-face="" x="541" y="11" width="218" height="214" rx="13" fill="url(#ember)" stroke="#bb946d" strokeWidth="2"/>
      <Art game="zzz" item={gear} box={[542,15,217,206]}/>
    </>}
    <Corners w={770} h={236} signal/>
  </g>;
}

function Plate({x,y,w,h,n,size,warm = undefined}) {
  const color=warm?gold:silver;
  return <g transform={`translate(${x} ${y})`} fill={color}>
    <Frame awakenedDial w={w} h={h} color={color} stroke={h<75?1.8:2.6} notch bg={warm?"#392e24":"#202632"} cut={6}/>
    <Frame x={4} y={4} w={w-8} h={h-8} color="#777b7c" stroke={1} notch/>
    {warm&&<>
      <ellipse cx={w/2} cy={h/2} rx={w*.66} ry={h*.8} fill="url(#sunlight)" opacity=".55"/>
      <Corners game="hsr" w={w} h={h} scale={.4}/>
      {[0,w].map(x=><Star key={x} x={x} y={h/2} size={8} fill="#ffe8a7"/>)}
    </>}
    <Label x={w/2} center y={h/2+size*.36} size={size} max={w-22} counter>{n}</Label>
  </g>;
}

function Warp({item,gear,count,copies,column,dense:d}) {
  const w=d?321:762,h=d?180:234,r=d?76:114,c=d?85:130,top=d?-7:-16;
  const arch=`M${c-r} ${h}V${top+r}a${r} ${r} 0 0 1 ${2*r} 0V${h}Z`;
  return <>
    <Frame awakenedFace x={1.5} y={d?.5:1.5} w={w-3} h={h-(d?1:3)} color="#afa0e5" bg={`url(#warp${d?column:column?"Right":""})`} notch stroke={2.4}/>
    <Frame x={d?6:8} y={d?6:8} w={w-(d?12:16)} h={h-(d?12:16)} color="#68588a" notch stroke={1}/>
    <Corners game="hsr" w={w} h={h} scale={d?.48:.86}/>
    <path d={arch} fill="#10151c"/>
    <path d={arch} fill={column%2?"url(#scarlet)":"url(#jade)"} stroke={column%2?"#ff8860":"#79ffff"} strokeWidth="6" className="obs-aura"/>
    <PortraitWindow game="hsr" bounds={[c-r,top,2*r,h-top]} outline={arch}
      foreground={<rect x={c-r} y={d?97:150} width={2*r} height={d?83:84} fill="url(#fade)"/>}>
      <Art game="hsr" item={item} dense={d} box={d?[0,-10,170,193]:[19,-11,223,236]}
        fallbackBox={d?[1,-10,168,176]:[19,-10,222,230]}/>
    </PortraitWindow>
    <path data-awakened-seam="" data-awakened-edge="" pathLength="100" d={arch} stroke="#d8d0ff" strokeWidth="3" fill="none"/>
    <Star x={c} y={top} size={10}/>
    <Label x={d?238:130} center y={d?39:215} size={d?24:29} max={d?139:210}>{item.name.toUpperCase()}</Label>
    {d?<Plate x={32} y={123} w={106} h={56} n={count} size={47} warm/>:
      <Plate x={gear?255:402} y={60} w={152} h={117} n={count} size={95} warm/>}
    {gear&&<>
      <Art game="hsr" item={gear} dense={d} box={d?[161,53,88,113]:[410,-12,202,254]}/>
      {d?<Plate x={246} y={91} w={68} h={65} n={copies} size={43}/>:
        <Plate x={611} y={60} w={137} h={117} n={copies} size={84}/>}
    </>}
  </>;
}

function CompactCard({game,item,gear,count,copies}) {
  const z=game==="zzz",g=game==="gi";
  const color=z?"#151514":g?"#f2e8d7":"#eee";
  const accent=z?"#ff541a":gold;
  const font=z?"Impact, sans-serif":g?"Cambria":"Arial";
  const weight=z?400:700;
  return <g fill={color}>
    {g?<GiLimitedFrame width={322} height={180} hot={item.slug==="arlecchino"}/>:
      <rect data-awakened-face="" width={322} height={180} rx={z?15:9} fill={z?"url(#ivory)":"url(#velvet)"} stroke={z?"#ede4d4":"#80beae"} strokeWidth={2}/>}
    {g?<HydroCharacterCard x={-6} y={-20} height={228} {...{item,count}} widePortrait/>:<>
      <rect x={7} y={7} width={148} height={166} rx={8} fill={z?"#242322":"#181d24"}/>
      {game!=="ww"&&<Corners game={game} w={322} h={180} scale={.46} signal={z}/>}
      <PortraitWindow game={game} bounds={[7,7,148,166]} radius={8}
        foreground={z&&<rect x={7} y={118} width={148} height={55} fill={count>0?accent:"#cbc4b6"}/>}>
        <Art game={game} item={item} box={game==="ww"?[-27,0,211,142]:[0,item.slug==="miyabi"?-27:-8,162,177]}
          fallbackBox={[0,-20,162,177]} fit="xMidYMid meet"/>
      </PortraitWindow>
      <g transform="translate(7 118)">
        {!z&&<Frame x={10} w={124} h={56} bg="#1c222b" color={gold}/>}
        <Label x={z?74:72} center y={z?50:45} size={z?57:48} weight={weight} font={font} max={107}
          fill={z?count?"#100f0e":"#514e49":gold} counter>{'×'+count}</Label>
      </g>
    </>}
    <Label data-awakened-name={z?"":undefined} x={g?248:236} center y={35} size={g?24:26} max={g?124:145} font={font} weight={weight} data-obs-role={g?"character-name":undefined}>{item.name.toUpperCase()}</Label>
    <path d={g?"M186 45H310":"M162 45H310"} stroke={accent} strokeWidth={2}/>
    {gear&&<>
      {g?<HydroCharacterCard tier="weapon" x={210} y={36} width={124} height={119} item={gear}/>:
        <Art game={game} item={gear} box={game==="ww"?[161,56,107,60]:[158,47,107,103]} fallbackBox={[158,47,107,103]}/>}
      {g?<GiFullBadge x={278} y={153} width={76} height={44} count={copies} weapon/>:
        <Label data-awakened-name={z?"":undefined} x={282} center y={162} size={z?43:42} max={60} font={font} weight={weight}
          fill={z?(copies>0?"#272523":"#716b61"):silver} counter>{'×'+copies}</Label>}
    </>}
    {g&&<GiFullBadge x={gear?190:247} y={109} width={gear?62:112} height={68} count={count}/>}
  </g>;
}

export default function OverlayCard(props) {
  const {game,dense}=props;
  const Card=dense&&game!=="hsr"?CompactCard:{gi:Wish,ww:Resonator,zzz:Agent,hsr:Warp}[game];
  return <Card {...props}/>;
}
