export default function GiTeyvatInlay({width, h, split = false, rateY = 0}) {
  const cx = width / 2;
  const half = width / 2 - 26;
  const tall = h >= 70;
  const end = tall ? h / 2 - 9 : 19;

  return <g pointerEvents="none" aria-hidden="true" data-gi-teyvat-inlay=""
    fill="none" stroke="#e2bd85" strokeWidth=".7" strokeLinejoin="round" strokeLinecap="round">
    {/* Mirror one corner inside the bevel. Leave the side jewels and text clear. */}
    {[1, -1].map(side => <g key={side} transform={`translate(${cx} 0) scale(${side} 1)`}>
      {[1, -1].map(edge => <g key={edge} transform={`translate(${half} ${edge === 1 ? 0 : h}) scale(1 ${edge})`}>
        <path d={`M-25 10H-8L0 18V${end}`} opacity=".42"/>
        <path d="M-13 12H-9L-3 18V21" opacity=".25"/>
        <path d="M-31 10l3-1.2 3 1.2-3 1.2Z" fill="#f4d7a4" stroke="none" opacity=".62"/>
        {tall && <path d={`M0 ${end}l-2 4 2 3 2-3Z`} opacity=".38"/>}
      </g>)}
    </g>)}

    {split && <g transform={`translate(${cx} 0)`} opacity=".48">
      <path d={`M0 16V${rateY ? rateY - 8 : h - 16}`}/>
      <path d="M0 9L2 12.5 0 16-2 12.5Z" fill="#f4d7a4" stroke="none"/>
    </g>}
    {rateY > 0 && <g transform={`translate(${cx} ${rateY})`}>
      {[1, -1].map(side => <g key={side} transform={`scale(${side} 1)`} opacity=".52">
        <path d={`M7 0H${half - 10}l4-2 4 2-4 2-4-2`}/>
        <path d="M9 0l4 2h12" stroke="#b7d8ff" opacity=".65"/>
      </g>)}
      <path d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6Z"
        fill="#b7d8ff" stroke="#ffe4a6" opacity=".78"/>
    </g>}
  </g>;
}
