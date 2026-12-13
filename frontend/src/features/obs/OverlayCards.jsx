import { Corners } from "./OverlayDetail.jsx";
import { PortraitWindow } from "./OverlayMotion.jsx";
import { Art, ArtWindow, Frame, Label, Star } from "./OverlayParts.jsx";

const gold = "url(#champagne)";
const silver = "#c6cbd2";

function Wish({item,gear,count,copies}) {
  const hot=item.slug==="arlecchino";
  const arch="M19 176V77a110 110 0 0 1 220 0V176Z";
  return <g fill="#ede8df">
    <rect width="739" height="178" rx="10" fill={hot?"url(#pyro)":"url(#hydro)"} stroke="#b69c73" strokeWidth="2"/>
    <Frame x={5} y={5} w={729} h={168} color="#786c5a" stroke={1}/>
    {[0,739].flatMap(x=>[0,178].map(y=><g key={x+"-"+y} transform={`translate(${x} ${y}) scale(${x?-1:1} ${y?-1:1})`}>
      <path d="M0 20Q0 0 9 0H20Q18 18 0 20" fill="#c6ac80"/><circle cx="7" cy="7" r="2" fill="#363440"/>
    </g>))}
    <g transform="translate(615 90)" fill="none" stroke="#c1eaff" opacity=".23">
      <circle r="83"/><circle r="75"/><path d="M0-100Q15-15 107 0Q15 15 0 100Q-15 15-107 0Q-15-15 0-100Z" strokeWidth="4"/>
    </g>
    <rect width="730" height="172" fill="url(#skyDust)" opacity=".55"/>
    <path d="M13 176V77a116 116 0 0 1 232 0V176" fill={hot?"#663d35":"#243b5b"} stroke="#bfa477" strokeWidth="2"/>
    <path d={arch} fill={hot?"url(#scarlet)":"url(#frost)"} stroke={hot?"#ffb38f":"#bdedff"} strokeWidth="5" className="obs-aura"/>
    <PortraitWindow game="gi" bounds={[19,-33,220,209]} outline={arch}>
      <Art game="gi" item={item} box={hot?[13,-36,232,274]:[14,-64,231,305]} fallbackBox={[11,-37,236,238]}/>
    </PortraitWindow>
    <path d={arch} fill="none" stroke="#bfa477"/>
    <Star x={129} y={-39} size={12}/><Star x={13} y={73}/><Star x={245} y={73}/>
    {gear&&<ArtWindow bounds={[495,-36,239,208]} radius={8}>
      <Art game="gi" item={gear} box={[478,-39,278,234]} fallbackBox={[505,-30,221,221]}/>
    </ArtWindow>}
    <Label x={gear?372:487} center y={55} size={49} font="Cambria,serif" max={gear?238:442}>{item.name.toUpperCase()}</Label>
    <path d={gear?"M256 68H487":"M256 68H710"} stroke="#917e64"/><Star x={259} y={68}/>
    <Label x={gear?309:488} center y={154} size={93} counter fill={gold} max={106}>{count}</Label>
    {gear&&<>
      <Star x={372} y={119} size={10}/>
      <Label x={436} center y={151} size={83} counter fill={gold} max={105}>{copies}</Label>
    </>}
  </g>;
}

function Resonator({item,gear,count,copies,column}) {
  const first=item.slug==="shorekeeper";
  const mask="M5 -12H290L233 194H5Z";
  return <g fill="#e2e0db">
    <rect y="-14" width="746" height="212" rx="11" fill={column?"url(#wine)":"url(#velvet)"} stroke="url(#brass)" strokeWidth="4"/>
    <path d={mask} fill={first?"#847246":"#753f40"}/>
    <PortraitWindow game="ww" bounds={[5,-12,285,206]} outline={mask}>
      <Art game="ww" item={item} box={first?[-77,-47,429,284]:[-62,-36,427,277]} fallbackBox={[-38,-58,362,281]}/>
    </PortraitWindow>
    <g transform="translate(0 -14)"><Corners w={746} h={212}/></g>
    <path d="M290 -12L233 194M638 -12l10 9h80" stroke="#aa956d" fill="none" strokeWidth="2"/>
    <Label x={300} y={37} size={37} max={430}>{first?"THE SHOREKEEPER":item.name.toUpperCase()}</Label>
    {(gear?[count,copies]:[count]).map((n,i)=><g key={i} transform={`translate(${i?368:260} 71)`}>
      <path d="M0 94L24 7Q26 0 35 0H117L90 94Z" fill={i?"url(#silver)":"url(#gold)"} stroke={i?"#ddd":"#ffe1a1"} strokeWidth="2"/>
      <path d="M5 90L28 5H111L87 90Z" stroke="#fff3cf" opacity=".65" fill="none"/>
      <Label x={58} center y={i?68:70} counter size={i?58:63} max={76} fill="#222427">{n}</Label>
    </g>)}
    {gear&&<>
      <rect x="491" y="49" width="243" height="140" rx="7" fill="#17171ba6" stroke="#686b70" strokeWidth="2"/>
      <Art game="ww" item={gear} box={first?[493,72,239,102]:[493,58,239,130]} fallbackBox={[493,50,239,139]}/>
    </>}
  </g>;
}

function Agent({item,gear,count,copies}) {
  const portraitOutline="M4 57L58 4H244L291 117L244 232H17L4 217Z";
  const name=({miyabi:"HOSHIMI MIYABI",ellen:"ELLEN JOE"})[item.slug]||item.name.toUpperCase();
  return <g fontFamily="Impact, sans-serif" fill="#080807">
    <rect width="770" height="236" rx="18" fill="url(#ivory)" stroke="#fff5db" strokeWidth="3"/>
    <rect width="770" height="236" rx="18" fill="url(#screenDots)"/>
    <path d="M4 25Q4 4 20 4H260L300 117L260 232H19Q4 232 4 214Z" fill="#fb521d"/>
    <path d={portraitOutline} fill="#201e1d"/>
    <path d="M9 73L78 7H110L9 149Z" fill="#2b2927"/>
    <PortraitWindow game="zzz" bounds={[4,4,287,228]} outline={portraitOutline}>
      <Art game="zzz" item={item} box={item.slug==="miyabi"?[-32,-32,371,387]:[-28,-17,369,329]} fallbackBox={[-24,-49,315,320]}/>
    </PortraitWindow>
    <path d={portraitOutline} fill="none" stroke="#ebe5d7" strokeWidth="6"/>
    <Label x={gear?414:516} center y={66} size={46} max={gear?230:410} weight={400}>{name}</Label>
    <rect x="304" y="87" width={gear?229:218} height="123" rx="11" fill="#d6cebc"/>
    <path d={gear?"M304 98Q304 87 315 87H438L407 210H315Q304 210 304 199Z":"M304 98Q304 87 315 87H522V210H315Q304 210 304 199Z"} fill="url(#flame)" stroke="#ffcb6a" strokeWidth="3" className="obs-fire"/>
    <Label x={gear?362:413} center y={188} size={97} weight={400} counter max={104}>{'×'+count}</Label>
    {gear&&<>
      <Label x={475} center y={181} size={81} weight={400} counter max={90} fill={copies?"#201f1e":"#635e55"}>{'×'+copies}</Label>
      <rect x="541" y="11" width="218" height="214" rx="13" fill="url(#ember)" stroke="#bb946d" strokeWidth="2"/>
      <Art game="zzz" item={gear} box={[542,15,217,206]}/>
    </>}
    <Corners w={770} h={236} signal/>
  </g>;
}

function Plate({x,y,w,h,n,size,warm = undefined}) {
  const color=warm?gold:silver;
  return <g transform={`translate(${x} ${y})`} fill={color}>
    <Frame w={w} h={h} color={color} stroke={h<75?1.8:2.6} notch bg={warm?"#392e24":"#202632"} cut={6}/>
    <Frame x={4} y={4} w={w-8} h={h-8} color="#777b7c" stroke={1} notch/>
    {warm&&<>
      <ellipse cx={w/2} cy={h/2} rx={w*.66} ry={h*.8} fill="url(#sunlight)" opacity=".55"/>
      <Corners w={w} h={h} scale={.53}/>
      {[0,w].map(x=><Star key={x} x={x} y={h/2} size={8} fill="#ffe8a7"/>)}
    </>}
    <Label x={w/2} center y={h/2+size*.36} size={size} max={w-22} counter>{n}</Label>
  </g>;
}

function Warp({item,gear,count,copies,column,dense:d}) {
  const w=d?321:762,h=d?180:234,r=d?76:114,c=d?85:130,top=d?-7:-16;
  const arch=`M${c-r} ${h}V${top+r}a${r} ${r} 0 0 1 ${2*r} 0V${h}Z`;
  return <>
    <Frame x={1.5} y={d?.5:1.5} w={w-3} h={h-(d?1:3)} color="#878e97" bg={`url(#warp${d?column:column?"Right":""})`} notch stroke={2.4}/>
    <Frame x={d?6:8} y={d?6:8} w={w-(d?12:16)} h={h-(d?12:16)} color="#59616a" notch stroke={1}/>
    <Corners w={w} h={h} scale={d?.48:.86}/>
    <path d={arch} fill="#10151c"/>
    <path d={arch} fill={column%2?"url(#scarlet)":"url(#jade)"} stroke={column%2?"#ff8860":"#79ffff"} strokeWidth="6" className="obs-aura"/>
    <PortraitWindow game="hsr" bounds={[c-r,top,2*r,h-top]} outline={arch}
      foreground={<rect x={c-r} y={d?97:150} width={2*r} height={d?83:84} fill="url(#fade)"/>}>
      <Art game="hsr" item={item} dense={d} box={d?[0,-10,170,193]:[19,-11,223,236]}
        fallbackBox={d?[1,-10,168,176]:[19,-10,222,230]}/>
    </PortraitWindow>
    <path d={arch} stroke="#d3bb87" strokeWidth="3" fill="none"/>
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
    <rect width={322} height={180} rx={z?15:9} fill={z?"url(#ivory)":g?item.slug==="arlecchino"?"url(#pyro)":"url(#hydro)":"url(#velvet)"} stroke={z?"#ede4d4":g?"#bea278":"#5c6164"} strokeWidth={2}/>
    {g&&<Frame x={4} y={4} w={314} h={172} color="#998465" stroke={1}/>}
    <rect x={7} y={7} width={148} height={166} rx={g?38:8} fill={z?"#242322":"#181d24"}/>
    <Corners w={322} h={180} scale={.46} signal={z}/>
    <PortraitWindow game={game} bounds={[7,7,148,166]} radius={g?38:8}
      foreground={z&&<rect x={7} y={118} width={148} height={55} fill={count>0?accent:"#cbc4b6"}/>}>
      <Art game={game} item={item} box={game==="ww"?[-27,0,211,142]:[0,item.slug==="miyabi"?-27:-8,162,177]}
        fallbackBox={[0,-20,162,177]} fit="xMidYMid meet"/>
    </PortraitWindow>
    <g transform="translate(7 118)">
      {!z&&<Frame x={10} w={124} h={56} bg="#1c222b" color={gold}/>}
      <Label x={z?74:72} center y={z?50:45} size={z?57:48} weight={weight} font={font} max={107}
        fill={z?count?"#100f0e":"#514e49":gold} counter>{g?count:'×'+count}</Label>
    </g>
    <Label x={236} center y={35} size={26} max={145} font={font} weight={weight}>{item.name.toUpperCase()}</Label>
    <path d="M162 45H310" stroke={accent} strokeWidth={2}/>
    {gear&&<>
      <Art game={game} item={gear} box={game==="ww"?[161,56,107,60]:[158,47,107,103]} fallbackBox={[158,47,107,103]}/>
      <Label x={282} center y={162} size={z?43:42} max={60} font={font} weight={weight}
        fill={z?(copies>0?"#272523":"#716b61"):silver} counter>{g?copies:'×'+copies}</Label>
    </>}
  </g>;
}

export default function OverlayCard(props) {
  const {game,dense}=props;
  const Card=dense&&game!=="hsr"?CompactCard:{gi:Wish,ww:Resonator,zzz:Agent,hsr:Warp}[game];
  return <Card {...props}/>;
}
