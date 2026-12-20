import { bevelFramePath } from "./giFrameGeometry.js";

function Crystal({x, y, size, diamond = false}) {
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="none">
    <path d={diamond ? "M0-1 1 0 0 1-1 0Z" : "M0-1Q.24-.24 1 0Q.24.24 0 1Q-.24.24-1 0Q-.24-.24 0-1Z"}
      fill="#ffe2a4"/>
    <path d="M0-.8.28-.28.8 0 .28.28 0 .8-.28.28-.8 0-.28-.28Z" fill="#91d6ff"/>
    <path d="M-.8 0H.8L.28.28 0 .8-.28.28Z" fill="#4878ad"/>
    <path d="M0-.72.11-.1.69 0 .11.1 0 .66-.11.1-.69 0-.11-.1Z" fill="#f7ffff"/>
  </g>;
}

function Crest({cx, y, bottom = false, metal}) {
  return <g transform={`translate(${cx} ${y}) scale(1 ${bottom ? -1 : 1})`}>
    {[1,-1].map(s => <g key={s} transform={`scale(${s} 1)`} stroke={metal} strokeWidth=".62">
      <path d="M0 9C7 1 13 9 20 4Q22 2 26 1M1 7C9 -1 12 9 19 3M4 5Q8 1 15 1"/>
      <path d="M3 7Q6 1 11 1Q7 2 3 7" fill="#ffe6b4" stroke="none"/>
    </g>)}
    <g transform={bottom ? "translate(0 1.4) scale(.7)" : "translate(0 2)"}>
      <path d="M0-5.6 5 0 0 6.5-5 0Z" fill="#19283d" stroke={metal} strokeWidth="1"/>
      <Crystal x={0} y={0} size={3.8} diamond/>
    </g>
  </g>;
}

function Side({h, x, sign, metal}) {
  const mid = h/2;
  const reach = Math.min(30,mid-7);
  return <g transform={`translate(${x} 0) scale(${sign} 1)`}>
    {[1,-1].map(edge => <g key={edge} transform={`translate(0 ${edge===1 ? 0 : h}) scale(1 ${edge})`}>
      <path d="M1 11L.5 3 9 3Z" fill="#132039" stroke={metal} strokeWidth=".9"/>
      <Crystal x={3.2} y={5.4} size={1.8} diamond/>
      {h>=70
        ? <path d={`M36 10H16L8 18V${mid-6}l2 3-2 3-2-3 2-3`} strokeWidth=".36"/>
        : <path d="M36 10H16L10 16" strokeWidth=".36"/>}
      {h>=70 && <path d="M22 12H17L11 18V24M12 14l2 2" strokeWidth=".27"/>}
      <path d="M40 8.7 43 10 40 11.3 37 10Z" fill="#e5c995" stroke="none"/>
      <circle cx="35" cy="10" r=".5" fill="#ffedc7" stroke="none"/>
      <g transform="translate(8.5 11) rotate(45)"><Crystal x={0} y={0} size={2.8}/></g>
      <g transform={`translate(0 ${mid}) scale(1 ${reach/30})`} stroke={metal} strokeWidth=".6">
        <path d="M-1-6C-9-11 2-23-3-30Q-4-31-4-29M-2-8Q-7-13-2-25"/>
      </g>
    </g>)}
    <path d={`M7 8H11L13 6H55M7 ${h-8}H11L13 ${h-6}H55`} opacity=".75" strokeWidth=".35"/>
    <g transform={`translate(0 ${mid})`}>
      <path d="M0-11 8 0 0 11-8 0Z" fill="#122039" stroke={metal} strokeWidth=".85"/>
      <Crystal x={0} y={0} size={5.5}/>
    </g>
  </g>;
}

function Divider({cx, y}) {
  return <g transform={`translate(${cx} ${y})`} strokeWidth=".48">
    {[1,-1].map(s => <g key={s} transform={`scale(${s} 1)`}>
      <path d="M6 0H49M51 0H59M50 0l2-1.5M50 0l2 1.5"/>
      <path d="M5 0C12-6 16 6 22 1S30 1 34 0M5 0C12 6 16-6 22-1S30-1 34 0" strokeWidth=".34"/>
      <path d="M5 0Q11-4 8-4.5Q6-4.8 7-3M5 0Q11 4 8 4.5Q6 4.8 7 3"/>
      <path d="M13 0l1.6-1 1.6 1-1.6 1Z M55 0Q58-.4 58-3Q59-.4 61 0Q59 .5 58 3Q58 .5 55 0Z" fill="#e4c38e" stroke="none"/>
    </g>)}
    <Crystal x={0} y={0} size={6.2}/>
  </g>;
}

export default function GiTeyvatInlay({width, h, id, split = false, rateY = 0}) {
  const cx = width / 2;
  const metal = `url(#${id}-stat-bevel)`;
  const frame = {x:18,y:2,width:width-36,height:h-4,cut:10};
  return <g pointerEvents="none" aria-hidden="true" data-gi-teyvat-inlay=""
    fill="none" stroke="#d9bd8c" strokeLinejoin="round" strokeLinecap="round">
    <path d={bevelFramePath(frame,4)} strokeWidth=".48"/>
    <Side h={h} x={18} sign={1} metal={metal}/>
    <Side h={h} x={width-18} sign={-1} metal={metal}/>
    <Crest cx={cx} y={2} metal={metal}/>
    <Crest cx={cx} y={h-2} metal={metal} bottom/>
    {split && <g transform={`translate(${cx} ${rateY ? 37 : h/2})`} strokeWidth=".35">
      {[1,-1].map(s => <path key={s} transform={`scale(1 ${s})`}
        d="M0 0V18M0 1C5 4 0 9 0 15M0 1C-5 4 0 9 0 15M0 0L3 0Q1 .6 0 3Q-1 .6-3 0Z"/>)}
      <path d="M0-2 1.5 0 0 2-1.5 0Z" fill="#ffe3a8"/>
    </g>}
    {rateY>0 && <Divider cx={cx} y={rateY}/>}
  </g>;
}
