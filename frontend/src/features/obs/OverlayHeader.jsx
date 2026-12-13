import { Frame, Label, Star } from "./OverlayParts.jsx";

const labels = ["WIN", "LOSS", "RATE"];
const palettes = {
  gi: ["#ffe4a6","#ffb4c1","#ffebb8"],
  ww: ["#ffe5a5","#f49790","#ffe2a3"],
  hsr: ["#dbbc7b","#c0c5cb","#f0d59b"],
};

const pullWidth = 470;
const pulls = [["noDoi", "NỔ ĐÔI", "DOUBLE"], ["noBa", "NỔ BA", "TRIPLE"]];

export function MultiPulls({language, game, scores, x, y, compact = false}) {
  const zzz = game === "zzz";
  const ink = zzz ? "#191817" : palettes[game][0];
  const height = compact ? 60 : 98;
  return <g transform={`translate(${x} ${y})`} fontFamily="Arial, sans-serif" fill={ink}>
    {zzz && <rect y={-height/2} width={pullWidth} height={height} rx={13} fill="url(#ivory)" stroke="#aa9677" strokeWidth="2"/>}
    <path d={zzz ? "M243 -24L227 24" : "M235 -22V22"} stroke={ink} strokeWidth={zzz?5:2} opacity=".55"/>
    {pulls.map(([key, label, englishLabel], i) => (
      <g key={key} transform={`translate(${i*pullWidth/2} 0)`}>
        <Label x={81} center y={13} size={34} width={i?107:122}>{language === "en" ? englishLabel : label}</Label>
        <Label x={186} center y={compact?17:22} size={compact?48:62} max={76}
          font={zzz?"Impact, sans-serif":undefined} weight={zzz?400:700}
          fill={zzz?ink:palettes[game][2]} counter data-stat={key}>{scores[key]??0}</Label>
      </g>
    ))}
  </g>;
}

function Signal({values,left,scores,notice,language}) {
  const width=(1583-left-pullWidth)/3;
  return <g fill="#080808" fontFamily="Impact, sans-serif">
    <rect x={27} y={18} width={1567} height={120} rx={17} fill="url(#ivory)" stroke="#c6af89" strokeWidth="3"/>
    {notice ? <Label x={94} y={87} center max={120} size={26} weight={400}>{notice}</Label> : <>
      <path d="M44 36h44L60 120H38Z" fill="#cec6b4"/>
      {Array.from({length:7},(_,i)=><path key={i} d={`M${63+i*10} 119l28 -82`} stroke="#c5bca9" strokeWidth={5}/>)}
    </>}
    <rect x={left-7} y={24} width={1594-left} height={108} rx={18} fill="#1c1c1c"/>
    {labels.map((label,i)=><g key={label} transform={`translate(${left+i*width} 29)`}>
      <rect width={width-9} height={98} rx={13} fill={["url(#flame)","#1d1c1b","#fc9b15"][i]}/>
      <path d="M3 13Q3 2 15 2H146L115 96H14Q3 96 3 84Z" fill={i===1?"#802228":"#f9551d"}/>
        <rect width={width-12} x={2} y={1} height={96} rx={11} fill="none" stroke={i===1?"#86282e":"#ffb630"} strokeWidth={3}/>
      {i!==1&&<>
        <rect width={width-9} height={98} rx={13} fill="url(#screenDots)"/>
        <path d="M109 52H146L151 46L156 59L163 31L170 72L177 43L182 52H216" fill="none" stroke="#ffe88b" strokeWidth="2.5" opacity={String(values[i]).length>1?.22:.85}/>
      </>}
      <Label x={22} y={65} size={43} weight={400} width={[75,91,89][i]} fill="#eee7d5">{label}</Label>
      <Label counter data-stat={["win","lose","rate"][i]} x={width-23} y={85} size={92} weight={400} textAnchor="end"
        width={Math.min(width-168,String(values[i]).length*(i===2?46:44))} fill={i===1?"#eee8d9":"#050505"}>{values[i]}</Label>
    </g>)}
    <MultiPulls language={language} game="zzz" scores={scores} x={1583-pullWidth} y={78}/>
  </g>;
}

export default function OverlayHeader({language,game,scores,rate,notice}) {
  const values=[scores.win??0,scores.lose??0,rate==null?"—":rate+"%"];
  const gi=game==="gi",warp=game==="hsr",zzz=game==="zzz";
  const left=170;
  if(zzz) return <Signal {...{values,left,scores,notice,language}}/>;
  const width=(1560-left-pullWidth)/3;
  const size=gi?80:warp?91:67;
  return <>
      {notice ? <Label x={89} y={87} center size={26} max={112} fill="#ebc67a">{notice}</Label> :
      <g transform="translate(89 78)" fill="none" stroke="#cfb378" strokeWidth="1.5">
        {warp&&<><ellipse rx="36" ry="10" transform="rotate(45)"/><ellipse rx="36" ry="10" transform="rotate(-45)"/></>}
        <circle r="73" fill="url(#sunlight)" stroke="none"/>
        <circle r="34" opacity=".4"/>
        <Star x={0} y={0} size={39} fill={warp?"#e0c383":"#bca682"}/>
        <Star x={0} y={0} size={gi?23:21} fill={gi?"#ffe5a1":"#191c1d"}/>
        {!warp&&<Star x={0} y={0} size={10} fill="#fff6d8"/>}
      </g>}
      <g className="obs-shadow">
        <Frame x={left} y={28} w={1560-left} h={100} cut={17} notch={gi||warp}
          color={warp?"#af9f82":"#c1ac85"} stroke={gi?1.5:warp?2.5:5} bg="url(#velvet)"/>
        {[left,1560].map(x=><g key={x} transform={`translate(${x} 78) scale(${x===left?1:-1} 1)`}>
          {[-1,1].map(side=><path key={side} transform={`scale(1 ${side})`} d="M7 6Q9 47 46 42T139 42Q108 21 85 33T19 30" stroke="#dfc492" fill="none" opacity=".72"/>)}
        </g>)}
        {gi?<><path d={`M${left+6} 28H1554Q1585 78 1554 128H${left+6}Q${left-30} 78 ${left+6} 28Z`} fill="none" stroke="#ac9777" strokeWidth="1.5"/>
          <Star x={left-11} y={78} size={13}/><Star x={1570} y={78} size={13}/></>
        :<Frame x={left+6} y={34} w={1560-left-12} h={88} cut={11} notch={warp} color={warp?"#696969":"#56595c"} stroke={1.5}/>}
        {labels.map((label,i)=><g key={label} transform={`translate(${left+i*width} 0)`} fill={palettes[game][i]}>
          {i>0&&(game==="ww"&&i===2?<image href="/obs-art/tacet-stars.svg" x={-28} y={65} width={56} height={26} className="obs-wave"/>:
            <><path d="M0 46V110" stroke="#a28f70"/><Star x={0} y={78} size={9}/></>)}
          <Label x={width*.245} center y={92} size={39} width={i===0?82:103} fill={gi?"#ead9b8":undefined}>{label}</Label>
          <Label center counter data-stat={["win","lose","rate"][i]} x={width*.68} y={78+size*.36} size={size} max={width*.44}
            className={i===2&&game!=="ww"?"obs-glint":""}>{values[i]}</Label>
        </g>)}
        <path d="M1090 39V117" stroke="#a28f70" strokeWidth={2}/>
        <Star x={1560-pullWidth} y={78} size={9}/>
        <MultiPulls language={language} game={game} scores={scores} x={1560-pullWidth} y={78}/>
      </g>
  </>;
}
