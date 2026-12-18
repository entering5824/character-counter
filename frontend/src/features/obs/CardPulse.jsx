import { useState } from "react";
import { Star } from "./OverlayParts.jsx";
import "./obs-css/events.css";

// Local coordinates follow each card, including the compact HSR plates.
const regions = {
  gi: [[19,-33,220,209],[495,-36,239,208]],
  ww: [[8,0,243,188],[493,50,239,139]],
  zzz: [[5,5,284,225],[542,15,217,206]],
  hsr: [[18,0,222,222],[410,0,202,228]],
  compact: [[7,7,148,113],[158,47,100,95]],
  rail: [[5,4,155,113],[161,53,88,113]],
};

function Motif({game, equipment}) {
  if (game === "gi") return <>
    {equipment ? <ellipse cx="100" cy="75" rx="87" ry="60" className="cc-ring"/> :
      <path className="cc-trace" pathLength="1" d="M9 140V67Q18 20 96 8L156 27L192 70V139"/>}
    {(equipment ? [[18,72],[99,15],[182,76]] : [[9,67],[96,8],[156,27],[192,70]]).map(([x,y],i) =>
      <g key={x} className="cc-star" style={{animationDelay:i*70+"ms"}}><Star x={x} y={y} size={11} fill="#fff2bd"/></g>)}
  </>;
  if (game === "hsr") return equipment ?
    <g clipPath="polygon(23% 0, 93% 9%, 79% 100%, 6% 91%)"><g className="cc-foil">
      <path d="M-14 0H27L-17 150H-58Z" fill="#b2ecff" fillOpacity=".32" stroke="none"/>
      <path d="M29 0L-15 150" stroke="white" strokeWidth="3"/>
      <path d="M39 0L-5 150" stroke="#e2bdff" strokeWidth="6"/>
    </g></g> : <g className="cc-warp">{[9,19,39,92,125,141].map((y,i)=>
      <path key={y} d={`M${i%3*32} ${y}h${i%2?64:119}`} stroke={i%2?"#f3cfff":"#b9f6ff"} strokeWidth={i%2?2:4}/>)}</g>;
  if (game === "zzz") return <>
    {equipment ? <circle cx="100" cy="75" r="64" strokeDasharray="9 4" className="cc-ring"/> :
      <path className="cc-stamp" strokeWidth="6" d="M4 36V4H41M159 4H196V36M196 114V146H159M41 146H4V114"/>}
    <path className="cc-trace" pathLength="1" d="M8 122H71L82 114L93 132L104 96L112 129L121 122H192" stroke="#fff1bd"/>
  </>;
  return <>
    {[0,130,260].map(delay=><ellipse key={delay} cx="100" cy="75" rx="94" ry="67"
      className="cc-ring" style={{animationDelay:delay+"ms"}} stroke={delay?"#a4e6eb":"#ffdfa2"}/>)}
    <image className="cc-tacet" href="/obs-art/tacet-stars.svg" x="10" y="94" width="180" height="54"/>
  </>;
}

export default function CardPulse({game, value, dense=false, equipment=false, bounds=undefined, outline=false}) {
  const [last,setLast] = useState({value,active:false});
  if (last.value !== value) setLast({value,active:value > last.value});
  if (!last.active) return null;
  const layout = dense ? game === "hsr" ? "rail" : "compact" : game;
  const [x,y,width,height] = bounds ?? regions[layout][equipment?1:0];
  return <svg key={value} x={x} y={y} width={width} height={height} viewBox="0 0 200 150"
    preserveAspectRatio="none" overflow="hidden" aria-hidden="true" pointerEvents="none"
    className="cc-pulse" style={{"--length":bounds?"520ms":equipment?"900ms":"760ms"}}
    onAnimationEnd={e=>{if(e.target===e.currentTarget) setLast({value,active:false});}}
    fill="none" stroke="var(--signal)" strokeWidth="2.6">
    {outline?<rect x="2" y="3" width="196" height="144" rx="5" strokeWidth="3"
      vectorEffect="non-scaling-stroke"/>:<Motif game={game} equipment={equipment}/>}
  </svg>;
}
