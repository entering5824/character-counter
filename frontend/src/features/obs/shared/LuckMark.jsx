const marks = {
  gi: <path d="M0-15Q2-3 13 0Q2 3 0 15Q-2 3-13 0Q-2-3 0-15M-11-12L-5-7L-8-5ZM11 12L5 7L8 5Z"/>,
  hsr: <>
    <ellipse rx="16" ry="6" transform="rotate(-35)" stroke="currentColor" strokeWidth="2" fill="none" style={{vectorEffect:"none"}}/>
    <path d="M-2-11L7 6L0 3L-6 10Z"/>
  </>,
  zzz: <path d="M-2-14H11L2-3H11L-9 15L-3 3H-12Z"/>,
  ww: <path d="M-14-3H-11V3H-14ZM-8-8H-4V8H-8ZM-2-14H2V14H-2ZM4-9H8V9H4ZM11-4H14V4H11Z"/>,
};

// Reserve the same space on either side of the threshold.
export default function LuckMark({game,x,y,size}) {
  return <g transform={`translate(${x} ${y}) scale(${size/36})`} className="obs-luck" role="img" aria-label="High Luck">
    <g className="obs-luck-symbol" fill="currentColor">
      <path d="M-18-10L-10-18H18V10L10 18H-18Z" fill="var(--luck-accent)"/>
      {marks[game]}
    </g>
  </g>;
}
