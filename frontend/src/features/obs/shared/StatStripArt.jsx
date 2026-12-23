import { statPanels } from "./columnStatPanels.js";
import { Star } from "./OverlayParts.jsx";
import StatPanelImage from "./StatPanelImage.jsx";

// Keep the corners and center notches at their original aspect ratio. Only
// stretch straight runs of metal. All source lettering stays outside the slices.
const trim = {
  hsr: { corner:76, edge:40, side:42, notch:0, scale:.48, face:"#171932" },
  zzz: { corner:110, edge:37, side:38, notch:80, scale:.47, face:"#19191b" },
  ww: { corner:108, edge:72, side:32, notch:230, scale:.31, face:"#191c20" },
};

export function StripFrame({game,id:overlayId,width,height,columnKind=undefined,index=0}) {
  const {width:w,height:h}=statPanels[game];
  const id=columnKind ? overlayId+"-"+columnKind : overlayId+"-strip-"+index;
  const {corner,edge,side,notch,face}=trim[game];
  const scale=columnKind ? width/w : trim[game].scale;
  const cap=corner*scale, rim=edge*scale, end=side*scale;
  const straight=game==="zzz"?125:corner;
  const run=(width-2*cap-notch*scale)/2;
  function slice(x,y,sw,sh,left,top,dw,dh) {
    // Keep the pattern repeat outside the visible ZZZ slice at fractional scales.
    const pad=game==="zzz"?2:0;
    const px=pad*sw/dw, py=pad*sh/dh;
    const tile=id+"-trim-"+x+"-"+y;
    return <g transform={`translate(${left} ${top})`}>
      <pattern id={tile} patternUnits="userSpaceOnUse" x={-pad} y={-pad} width={dw+2*pad} height={dh+2*pad}
        viewBox={`${x-px} ${y-py} ${sw+2*px} ${sh+2*py}`} preserveAspectRatio="none">
        <use href={`#${id}-trim`}/>
      </pattern>
      <rect width={dw} height={dh} fill={`url(#${tile})`}/>
    </g>;
  }
  return <g aria-hidden="true" pointerEvents="none">
    <defs>
      <StatPanelImage game={game} id={id+"-trim"}/>
      {game==="hsr" && <>
        <linearGradient id={id+"-night"} x2="0" y2="1">
          <stop stopColor="#17182f"/><stop offset=".52" stopColor="#343973"/><stop offset="1" stopColor="#2a4163"/>
        </linearGradient>
        <pattern id={id+"-dust"} patternUnits="userSpaceOnUse" width="147" height="67">
          <path d="M4 16h1M25 57h2M40 4h1M58 46h1M98 15h2M128 41h1M115 58h1M77 25h1" stroke="#9ecbff" opacity=".56"/>
          {!columnKind && <>
            <Star x={46} y={13} size={2.6} fill="#849bdf"/>
            <Star x={93} y={57} size={2} fill="#c9dafc"/>
          </>}
        </pattern>
      </>}
    </defs>
    <rect x={end-1} y={rim-1} width={width-2*end+2} height={height-2*rim+2}
      fill={face}/>
    {game==="zzz" && <rect x={end} y={rim} width={width-2*end} height={height-2*rim}
      fill={`url(#${overlayId}-dots)`}/>}
    {[false,true].map(bottom=>{
      const sy=bottom?h-edge:0, y=bottom?height-rim:0;
      // The column has the original aspect ratio across the full border.
      if(columnKind) return <g key={String(bottom)}>{slice(0,sy,w,edge,0,y,width,rim)}</g>;
      return <g key={String(bottom)}>
        {slice(0,sy,corner,edge,0,y,cap,rim)}
        {slice(straight,sy,8,edge,cap,y,run,rim)}
        {notch>0 && slice((w-notch)/2,sy,notch,edge,cap+run,y,notch*scale,rim)}
        {slice(w-straight-8,sy,8,edge,width-cap-run,y,run,rim)}
        {slice(w-corner,sy,corner,edge,width-cap,y,cap,rim)}
      </g>;
    })}
    {slice(0,edge,side,h-2*edge,0,rim,end,height-2*rim)}
    {slice(w-side,edge,side,h-2*edge,width-end,rim,end,height-2*rim)}
    {game==="hsr" && <>
      <rect x="12" y="9" width={width-24} height={height-18} rx="19" fill={`url(#${id}-night)`}/>
      <rect x="12" y="9" width={width-24} height={height-18} rx="19" fill={`url(#${id}-dust)`}/>
      {[0,width].map(x=><g key={x} transform={`translate(${x} ${height/2}) scale(${x?-1:1} 1) scale(${columnKind ? .67 : 1}) translate(0 -41)`}>
        <path d="M18 31L31 39L20 47L28 54" stroke="#83a8f0" strokeWidth=".65" fill="none"/>
        {[[18,31],[31,39],[20,47],[28,54]].map(([sx,sy])=>
          <Star key={sy} x={sx} y={sy} size={sy===39?3:2} fill="#b8d4ff"/>)}
      </g>)}
    </>}
    {game==="ww" && <>
      <rect x="11" y="20" width={width-22} height={height-31} rx="6" fill={`url(#${overlayId}face)`}/>
      <path d={`M5 34V16L16 5H${width/2-26}l8 6h36l8-6H${width-16}l11 11v18`} fill="none" stroke="#92d8cd" strokeWidth="1.8"/>
    </>}
  </g>;
}

export function StripDivider({game,x,y}) {
  return <g transform={`translate(${x} ${y})`} aria-hidden="true">
    {game==="gi" ? <>
      <path d="M0-23V23M0-5Q-6-10 0-17Q6-10 0-5M0 5Q-6 10 0 17Q6 10 0 5" stroke="#d9bd8c" strokeWidth=".7" fill="none"/>
      <Star x={0} y={0} size={5} fill="#ffe7ac"/>
    </> : game==="hsr" ? <>
      <path d="M0-20V20M0-16l-3-4 3-4 3 4Z M0 16l-3 4 3 4 3-4Z" stroke="#d9bd8c" strokeWidth=".75" fill="none"/>
      <Star x={0} y={0} size={3} fill="#fff0ce"/>
    </> : game==="zzz" ? <>
      <path d="M1-18V18" stroke="#424246" strokeWidth="2"/>
      <path d="M-1-18V18" stroke="#070709" strokeWidth="3"/>
    </> : <path d="M0-15V15M-2-17H2M-2 17H2" stroke="#777f89" strokeWidth="1.2"/>}
  </g>;
}
