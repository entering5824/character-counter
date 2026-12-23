import LuckMark from "./LuckMark.jsx";
import { Label } from "./OverlayParts.jsx";
import { statPanels } from "./columnStatPanels.js";
import StatPanelImage from "./StatPanelImage.jsx";

// Use the original WW casing with a vector readout so the labels survive downscaling.
function ResonanceOutcome({fields}) {
  return <>
    <path d="M14 107V42L46 10H135L160 31H300L325 10H414L446 42V107M14 252V316L46 348H135L160 327H300L325 348H414L446 316V252" stroke="#9adbd7" strokeWidth="5" fill="none"/>
    <rect x="56" y="74" width="348" height="234" fill="#181c21"/>
    <path d="M46 219H414M230 84V192" stroke="#64777b" strokeWidth="3"/>
    <path d="M184 219H205L212 209L222 229L232 200L241 224L248 213L255 219H276" fill="none" stroke="#8ff3db" strokeWidth="5"/>
    {fields.map(({key,label,value})=>{
      const rate=key==="rate";
      const x=key==="win"?130:329;
      return <g key={key}>
        <Label centerInk x={rate?129:x} y={rate?273:98} size={40} max={134} fill="#ece9de" data-obs-role="stat-label" data-obs-stat={key}>{label}</Label>
        <Label centerInk counter fitFont x={x} y={rate?273:163} size={rate?61:85} max={rate?133:153} data-stat={key}
          style={{fill:key==="lose"?"#ffb7b1":"#f3f6fc"}}>{value}</Label>
      </g>;
    })}
  </>;
}

export default function ColumnOutcome({game,id,fields}) {
  const p=statPanels[game], z=game==="zzz";
  const valueStyle={fill:p.ink,stroke:z?"#090604":"none",strokeWidth:z?7:0,
    paintOrder:"stroke fill",filter:z?"drop-shadow(0 2px 0 #f28923)":"none"};
  const rateLimit=z?112:p.limit;
  const rateOffset=z?6:0;
  return <g className="obs-summary" transform={`scale(${180/p.width})`}>
    <StatPanelImage game={game} id={id+"-outcome"}/>
    {game==="ww" ? <ResonanceOutcome fields={fields}/> : fields.map(({key,value,label})=>{
      const rate=key==="rate", i=rate?2:key==="win"?0:1;
      const x=p.columns[i===0?0:1]+(rate?rateOffset:0), y=rate?p.rate:p.row;
      const [start,end]=p.wells[i], gradient=id+"-well-"+key;
      const diagonal=game==="hsr"&&!rate;
      const reverse=diagonal&&i===1;
      const feather=gradient+"-edge";
      // Keep the source's slashed zero and dash only for their exact values.
      const original=String(value)===(rate?"—":"0");
      const w=rate?60:z?59:53, h=rate?22:z?77:66;
      return <g key={key} aria-label={label+" "+value}>
        {original ? <rect data-stat={key} x={x-w/2} y={y-h/2} width={w} height={h} fill="transparent">
          <title>{value}</title>
        </rect> : <>
          <linearGradient id={gradient} x1={reverse?1:0} x2={diagonal && !reverse ? .45 : 0} y2={reverse ? .65 : 1}>
            <stop stopColor={start}/><stop offset="1" stopColor={end}/>
          </linearGradient>
          {diagonal && <>
            <radialGradient id={feather}>
              <stop offset=".68" stopColor="white"/>
              <stop offset="1" stopColor="white" stopOpacity="0"/>
            </radialGradient>
            <mask id={feather+"-mask"}>
              <rect x={x-38} y={y-48} width="76" height="96" fill={`url(#${feather})`}/>
            </mask>
          </>}
          {diagonal
            ? <rect x={x-38} y={y-48} width="76" height="96" mask={`url(#${feather}-mask)`} fill={`url(#${gradient})`}/>
            : <rect x={x-w/2} y={y-h/2} width={w} height={h} rx={rate?4:12} fill={`url(#${gradient})`}/>}
          <Label centerInk counter fitFont data-stat={key} x={x} y={y}
            size={rate?58:p.size} max={rate?rateLimit:p.limit}
            style={valueStyle}>{value}</Label>
        </>}
      </g>;
    })}
    <LuckMark game={game} x={p.width/2} y={p.rate} size={z?42:58}/>
  </g>;
}
