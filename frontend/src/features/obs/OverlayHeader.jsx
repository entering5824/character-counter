import { useId, useLayoutEffect, useRef } from "react";
import GiStatPaint from "./GiStatPaint.jsx";
import { Label, Star } from "./OverlayParts.jsx";
import { getVisiblePulls, multiPullWidth } from "./obsPulls.js";

const labels = ["WIN", "LOSS", "RATE"];
const palettes = {
  gi: ["#ffe4a6","#ffb4c1","#ffebb8"],
  ww: ["#b5ffec","#ffa695","#fff1c9"],
  hsr: ["#bff6ff","#e0c2ff","#faf3ff"],
};

function DoubleMark({game,pull,x,y,size}) {
  if (game !== "gi" || pull !== "noDoi") return null;
  return <g transform={`translate(${x} ${y})`} fill="#9eedff" aria-hidden="true">
    <Star x={-size*.5} y={0} size={size}/>
    <Star x={size*.65} y={-size*.65} size={size*.65}/>
  </g>;
}

export function MultiPulls({game, scores, x, y, compact = false}) {
  const pulls = getVisiblePulls(game, scores);
  if (!pulls.length) return null;
  const pullWidth = multiPullWidth(pulls.length);
  if (pulls.length > 3) {
    // Eight fields maximum (three presets + five custom). Keep within the
    // existing 470-unit header allocation rather than extending past it.
    const cols = Math.ceil(pulls.length/2), cell = pullWidth/cols, rowH = compact?27:44;
    const ink = game === "zzz" ? "#fff1d7" : palettes[game][0];
    return <g transform={`translate(${x} ${y})`} fill={ink}>
      {pulls.map(({key,label,value},i)=><g key={key} data-pull={key} transform={`translate(${(i%cols)*cell} ${Math.floor(i/cols)*rowH-rowH})`}>
        <DoubleMark game={game} pull={key} x={cell*.27} y={rowH*.21} size={4}/>
        <Label center x={cell*.27} y={rowH*.72} size={compact?12:17} max={cell*.47}>{label}</Label>
        <Label center counter x={cell*.76} y={rowH*.77} size={compact?20:27} max={cell*.43} data-stat={key}>{value}</Label>
      </g>)}
    </g>;
  }
  if (pulls.length === 3) {
    return <g transform={`translate(${x} ${y})`} fill={game==="zzz"?"#fff1d7":palettes[game][0]}>
      {pulls.map(({key, label, value}, i) => (
        <g key={key} data-pull={key} transform={`translate(${(i + .5) * pullWidth / pulls.length} 0)`}>
          <DoubleMark game={game} pull={key} x={-51} y={compact?-14:-20} size={7}/>
          <Label center x={0} y={compact ? -9 : -13} size={compact ? 17 : 23} max={pullWidth/pulls.length-12}>{label}</Label>
          <Label center counter x={0} y={compact ? 23 : 32} size={compact ? 30 : 44} max={140} data-stat={key}>{value}</Label>
        </g>
      ))}
    </g>;
  }
  const zzz = game === "zzz";
  const ink = zzz ? "#191817" : palettes[game][0];
  const height = compact ? 60 : 98;
  return <g transform={`translate(${x} ${y})`} fontFamily="Arial, sans-serif" fill={ink}>
    {zzz && <rect y={-height/2} width={pullWidth} height={height} rx={13} fill="url(#ivory)" stroke="#aa9677" strokeWidth="2"/>}
    {pulls.length > 1 && <path d={zzz ? "M243 -24L227 24" : "M235 -22V22"} stroke={ink} strokeWidth={zzz?5:2} opacity=".55"/>}
    {pulls.map(({key, label, value}, i) => (
      <g key={key} data-pull={key} transform={`translate(${i*235} 0)`}>
        <DoubleMark game={game} pull={key} x={81} y={-28} size={8}/>
        <Label x={81} center y={13} size={34} max={label === "DOUBLE" ? 122 : 107}>{label}</Label>
        <Label x={186} center y={compact?17:22} size={compact?48:62} max={76}
          font={zzz?"Impact, sans-serif":undefined} weight={zzz?400:700}
          fill={zzz?ink:palettes[game][2]} counter data-stat={key}>{value}</Label>
      </g>
    ))}
  </g>;
}

function Divider({game}) {
  if(game!=="gi") return null;
  return <><path d="M0 43V113" stroke="#d6ae68" strokeWidth="2"/><Star x={0} y={78} size={12} fill="#ffe69a"/></>;
}

function StatPanel({game,id}) {
  if(game==="gi") return <g aria-hidden="true" strokeLinejoin="round">
    <GiStatPaint id={id}/>
    <path d="M194 24H1536Q1540 52 1578 78Q1540 104 1536 132H194Q190 104 152 78Q190 52 194 24Z"
      data-awakened-rim="" fill={`url(#${id}-stat-bevel)`} stroke="#584026" strokeWidth="2"/>
    <path d="M197 28H1533Q1538 54 1572 78Q1538 102 1533 128H197Q192 102 158 78Q192 54 197 28Z"
      fill="#35271f" stroke="#fff0c5" strokeOpacity=".68" strokeWidth="1.4"/>
    <path d="M200 33H1530Q1538 60 1564 78Q1538 96 1530 123H200Q192 96 166 78Q192 60 200 33Z"
      data-awakened-face="" fill={`url(#${id}-stat-inlay)`} stroke="#e8c47c" strokeOpacity=".72" strokeWidth="1.4"/>
    {[157,1573].map(x=><g key={x} transform={`translate(${x} 78)`}>
      <path d="M0-27L17 0 0 27-17 0Z" fill={`url(#${id}-stat-inlay)`} stroke={`url(#${id}-stat-bevel)`} strokeWidth="3"/>
      <g data-gi-celestial-mark=""><Star x={0} y={0} size={16} fill="#fff2ad"/></g>
    </g>)}
  </g>;
  if(game==="hsr") return <g>
    <path data-awakened-face="" d="M150 50L178 22H1578V106L1550 134H150Z" fill="#140f30" stroke="#ab9ce7" strokeWidth="3"/>
    <path data-awakened-seam="" data-awakened-edge="" pathLength="100" d="M151 63L185 29H1092L1112 45H1558M1577 93L1543 127H640L620 111H170" fill="none" stroke="#9581ec" strokeWidth="2" opacity=".45"/>
    <path d="M150 55L181 24H380M1578 101L1547 132H1348" stroke="#a4f4ff" strokeWidth="5" fill="none"/>
    {[0,1,2].map(i=><path key={i} d={`M${1532+i*15} 36l9 -10`} stroke="#e7cbff" strokeWidth="7"/>)}
  </g>;
  return <g>
    <path data-awakened-face="" d="M171 26H1580L1555 130H146Z" fill="#081d20" stroke="#74c1b0" strokeWidth="3"/>
    <path data-awakened-seam="" data-awakened-edge="" d="M175 34H523M1202 122H1550" stroke="#c5f7d8" strokeWidth="3"/>
    {[0,1,2,3,4].map(i=><path key={i} d={`M${169-i*4} ${39+i*19}l-3 12`} stroke="#ffe8a6" strokeWidth="6"/>)}
  </g>;
}

function SignalMark({scores,motion}) {
  const previous = useRef(scores);
  const arrows = useRef(null);
  const pulse = useRef(null);
  const sweep = useRef(null);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = scores;
    if (!motion || before === scores) return;
    let animation;
    if (scores.win > before.win) {
      animation = sweep.current.animate([
        {transform:"translateX(-45px)",opacity:0},
        {transform:"translateX(30px)",opacity:1,offset:.4},
        {transform:"translateX(135px)",opacity:0},
      ], 420);
    } else if (scores.lose > before.lose) {
      animation = arrows.current.animate([0,-3,2,-1,0].map((x,i)=>({
        transform:`translateX(${x}px)`,opacity:i%2?.55:1,
      })), {duration:200,easing:"steps(4,end)"});
    } else if (Object.keys(scores).some(key=>typeof scores[key]==="number" && scores[key]>(before[key]??0))) {
      animation = pulse.current.animate([{opacity:0},{opacity:1,offset:.18},{opacity:0}],300);
    }
    return () => animation?.cancel();
  }, [scores,motion]);

  const arrow = "M0 0H14L34 30L14 60H0L19 30Z";
  return <g aria-hidden="true">
    <path d="M40 33H150L160 43L138 123H50L40 113Z" fill="#191919" stroke="#454545" strokeWidth={1.4}/>
    <path d="M40 33H100L97 37H40Z" fill="#FF641F"/>
    <path d="M50 116H134L132 119H53Z" fill="#454545"/>
    <g ref={arrows}>
      {["#A7A69E","#F0EDDF","#FF641F"].map((fill,i)=>(
        <g key={fill} transform={`translate(${49+i*28} 48)`}>
          <path className="cc-chevron" style={{animationDelay:i*.8+"s"}} d={arrow} fill={fill}/>
          <path d="M2 5H12L16 11H6Z M5 48H15L11 54H1Z" fill="#191919" opacity={.65}/>
        </g>
      ))}
      <g ref={pulse} opacity="0" fill="#ff641f">
        {[49,77,105].map(x=><path key={x} transform={`translate(${x} 48)`} d={arrow}/>)}
      </g>
    </g>
    <svg x="44" y="44" width="99" height="68" overflow="hidden">
      <g ref={sweep} opacity="0">
        <path d="M18 0H48L30 68H0Z" fill="#ff641f" opacity=".85"/>
        <path d="M27 0H39L21 68H9Z" fill="#fffbe1"/>
      </g>
    </svg>
    <path d="M143 92L152 58M139 106L141 98" stroke="#FF641F" strokeWidth={2}/>
    <path d="M47 40H60M47 44H54" stroke="#696969" strokeWidth={1.5}/>
  </g>;
}

function Signal({values,left,scores,notice,motion}) {
  const pullWidth=multiPullWidth(getVisiblePulls("zzz",scores).length);
  const width=(1583-left-pullWidth)/3;
  return <g fill="#080808" fontFamily="Impact, sans-serif">
    <rect data-awakened-rim="" x={27} y={18} width={1567} height={120} rx={17} fill="url(#ivory)" stroke="#c6af89" strokeWidth="3"/>
    {notice ? <Label x={94} y={87} center max={120} size={26} weight={400}>{notice}</Label> :
      <SignalMark scores={scores} motion={motion}/>}
    <rect x={left-7} y={24} width={1594-left} height={108} rx={18} fill="#1c1c1c"/>
    {labels.map((label,i)=><g key={label} transform={`translate(${left+i*width} 29)`}>
      <rect data-awakened-face={i===1?undefined:""} width={width-9} height={98} rx={13} fill={["url(#flame)","#1d1c1b","#fc9b15"][i]}/>
      <path data-awakened-grain={i===1?undefined:""} d="M3 13Q3 2 15 2H146L115 96H14Q3 96 3 84Z" fill={i===1?"#802228":"#f9551d"}/>
        <rect data-awakened-edge={i===1?undefined:""} width={width-12} x={2} y={1} height={96} rx={11} fill="none" stroke={i===1?"#86282e":"#ffb630"} strokeWidth={3}/>
      {i!==1&&<>
        <rect width={width-9} height={98} rx={13} fill="url(#screenDots)"/>
        <path className="cc-ecg" pathLength="100" d="M109 52H146L151 46L156 59L163 31L170 72L177 43L182 52H216" fill="none" stroke="#ffe88b" strokeWidth="2.5" opacity={String(values[i]).length>1?.22:.85}/>
      </>}
      <Label data-obs-role="stat-label" data-obs-stat={["win","lose","rate"][i]} x={22} y={65} size={40} weight={400} width={[75,91,89][i]} fill="#eee7d5">{label}</Label>
      <Label counter data-stat={["win","lose","rate"][i]} x={width-23} y={85} size={92} weight={400} textAnchor="end"
        width={Math.min(width-168,String(values[i]).length*(i===2?46:44))} fill={i===1?"#eee8d9":"#050505"}>{values[i]}</Label>
    </g>)}
    <MultiPulls game="zzz" scores={scores} x={1583-pullWidth} y={78}/>
  </g>;
}

export default function OverlayHeader({game,scores,rate,notice,motion}) {
  const id=useId();
  const values=[scores.win??0,scores.lose??0,rate==null?"—":rate+"%"];
  const gi=game==="gi",warp=game==="hsr",zzz=game==="zzz";
  const left=170;
  if(zzz) return <Signal {...{values,left,scores,notice,motion}}/>;
  const pullWidth=multiPullWidth(getVisiblePulls(game,scores).length);
  const width=(1560-left-pullWidth)/3;
  const size=gi?104:warp?91:76;
  return <>
      {notice ? <Label x={89} y={87} center size={26} max={112} fill="#ebc67a">{notice}</Label> :
      <g transform="translate(80 78)" fill="none">
        {gi ? <>
          <circle r="62" fill="url(#sunlight)"/>
          <circle r="35" stroke="#f4cf78" strokeWidth="3"/>
          <path d="M0-52L14-14 52 0 14 14 0 52-14 14-52 0-14-14Z" fill="url(#brass)"/>
          <Star x={0} y={0} size={26} fill="#fffadc"/>
        </> : warp ? <>
          <circle r="34" fill="#322565" stroke="#cfbafa" strokeWidth="3"/>
          <ellipse rx="57" ry="13" transform="rotate(-32)" stroke="#9af3ff" strokeWidth="4"/>
          <Star x={0} y={0} size={31} fill="#fff4ff"/>
          <Star x={35} y={-33} size={8} fill="#a6ffff"/>
        </> : <image href="/obs-art/tacet-stars.svg" x="-57" y="-27" width="114" height="54" className="cc-tacet"/>}
      </g>}
      <g className="obs-shadow" data-gi-stat-panel={gi?true:undefined}>
        <StatPanel {...{game,id}}/>
        {labels.map((label,i)=><g key={label} transform={`translate(${left+i*width} 0)`} fill={palettes[game][i]}>
          {i>0&&<Divider game={game}/>}
          {gi&&i<2&&<path aria-hidden="true" data-outcome-symbol={i===0?"win":"lose"}
            transform={`translate(${width*.245} 51) scale(1 ${i===0?1:-1})`} d="M-9 6 0-6 9 6Z"/>}
          <Label data-obs-role="stat-label" data-obs-stat={["win","lose","rate"][i]} x={width*.245} center y={92} size={gi?46:i===2?33:warp?39:33} max={gi?width*.39:undefined} width={gi?undefined:i===0?85:108} fill={gi?"#fff2ce":undefined}>{label}</Label>
          <Label center counter data-stat={["win","lose","rate"][i]} x={width*(i===2?.7:.68)} y={78+(i===2?(gi?90:74):size)*.36} size={i===2?(gi?90:74):size} max={width*.46}
            className={i===2&&game!=="ww"?"obs-glint":""}>{values[i]}</Label>
        </g>)}
        {pullWidth>0&&<g transform={`translate(${1560-pullWidth} 0)`}><Divider game={game}/></g>}
        <MultiPulls game={game} scores={scores} x={1560-pullWidth} y={78}/>
      </g>
  </>;
}
