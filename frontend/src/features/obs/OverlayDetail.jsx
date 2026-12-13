import { Star } from "./OverlayParts.jsx";

const metals = {
  brass: ["#94744e", "#ffefbb", "#ac8956", "#f2d59b", "#91734a"],
  ivory: ["#fff9eb", "#e8dec9", "#fff7e8", "#dacbb1"],
  flame: ["#ffb438", "#ff731b", "#fe4910", "#bc2e11"],
  ember: ["#211e1a", "#2e241e", "#753719"],
  velvet: ["#181c25", "#293443", "#1d2531"],
  wine: ["#301d23", "#602d2a", "#361d20"],
  champagne: ["#fff9de", "#ffe8a7", "#e6bb68"],
};
const lights = {sunlight:"#ffcb6a", frost:"#78ceff", jade:"#52f5ee", scarlet:"#ff4545", fire:"#ff6719"};

function Finishes() {
  return <defs>
    {Object.entries(metals).map(([id,colors])=>
      <linearGradient key={id} id={id} x2={id==="brass"?1:0} y2="1">
        {colors.map((color,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}
      </linearGradient>)}
    {Object.entries(lights).map(([id,color])=>
      <radialGradient key={id} id={id}>
        <stop stopColor={color} stopOpacity=".68"/>
        <stop offset=".5" stopColor={color} stopOpacity=".22"/>
        <stop offset="1" stopColor={color} stopOpacity="0"/>
      </radialGradient>)}
    <pattern id="screenDots" width="6" height="6" patternUnits="userSpaceOnUse">
      <path d="M1 1h1M4 4h1" stroke="#351005" strokeWidth="2" strokeLinecap="round" opacity=".12"/>
    </pattern>
    <pattern id="skyDust" width="397" height="239" patternUnits="userSpaceOnUse">
      {Array.from({length:29},(_,i)=><circle key={i} cx={(i*179)%397} cy={(i*i*41)%239} r={i%4*.36+.38} fill={i%3?"#c3ebff":"#ffe2a1"} opacity={.2+i%5*.13}/>)}
      <Star x={315} y={169} size={5} fill="#b3e4fa"/>
      <circle cx={315} cy={169} r={13} fill="url(#frost)" opacity=".65"/>
    </pattern>
  </defs>;
}

export function Corners({w,h,signal=false,scale=1}) {
  return [0,w].flatMap(x=>[0,h].map(y=>
    <g key={x+"-"+y} transform={`translate(${x} ${y}) scale(${x?-scale:scale} ${y?-scale:scale})`}>
      {signal?<g className="obs-fire">
        <path d="M-5 52V10L10-5H72L82 3H15L3 15V44Z" fill="url(#flame)" stroke="#ffb068" strokeWidth="1.6"/>
        <path d="M9 35V16L16 9H35Z" fill="#ff862a" stroke="#ffe6a4"/>
      </g>:<g stroke="url(#brass)" fill="none" strokeWidth="2">
        <path d="M1 46Q3 5 23 5H68L80 0M5 31Q5 7 31 5M5 5Q23 6 23 24Q7 24 5 5Z"/>
        <path d="M7 59V36Q14 26 25 26Q26 13 37 10H57" strokeWidth="1"/>
        <Star x={14} y={14} size={4}/>
      </g>}
    </g>));
}

export function Backdrop({game,w,h}) {
  const signal=game==="zzz";
  const sky=game==="gi";
  return <g>
    <Finishes/>
    <ellipse cx={w*.5} cy={h} rx={w*.76} ry={h*.89} fill={signal?"url(#fire)":"url(#frost)"} opacity={signal?.28:.22}/>
    {signal?<><rect width={w} height={h} fill="url(#screenDots)"/>
      <path d={`M0 0H210L0 214ZM${w} ${h}h-280l280-280Z`} fill="#ff7130" opacity=".08"/>
    </>:<>
      {game!=="hsr"&&<g transform={`translate(${w/2} ${h*.52})`} stroke="#b3d5e9" strokeWidth="2" fill="none" opacity=".11">
        {[315,487,573,640,692].map(r=><circle key={r} r={r} strokeDasharray={r===573?"4 5":undefined}/>)}
        {[15,65,115,165].map(angle=><path key={angle} transform={`rotate(${angle})`} d="M-890 0H890M-641 0L0 -487L641 0L0 487Z" strokeWidth="1"/>)}
      </g>}
      <rect width={w} height={h} fill="url(#skyDust)" opacity={sky?.55:.18}/>
      {game==="hsr"&&[0,w].flatMap(x=>[0,h].map(y=><g key={x+"-"+y} transform={`translate(${x} ${y}) scale(${x?-1:1} ${y?-1:1})`}>
        <path d="M17 140V46Q46 46 46 16H145M25 100V53Q51 50 53 24H100" stroke="#c9b388" fill="none" strokeWidth="2"/>
        <Star x={25} y={25} size={11}/>
      </g>))}
    </>}
  </g>;
}
