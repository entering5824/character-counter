import { Label } from "./OverlayParts.jsx";
import { statPanels } from "./columnStatPanels.js";

export default function ColumnOutcome({game,id,fields}) {
  const p=statPanels[game], z=game==="zzz";
  return <g className="obs-summary" transform={`scale(${180/p.width})`}>
    <image href={p.src} width={p.width} height={p.height}/>
    {fields.map(({key,value,label})=>{
      const rate=key==="rate", i=rate?2:key==="win"?0:1;
      const x=p.columns[i===0?0:1], y=rate?p.rate:p.row;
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
            size={rate?52:p.size} max={p.limit}
            style={{fill:p.ink,stroke:z?"#090604":"none",strokeWidth:z?7:0,
              paintOrder:"stroke fill",filter:z?"drop-shadow(0 2px 0 #f28923)":"none"}}>{value}</Label>
        </>}
      </g>;
    })}
  </g>;
}
