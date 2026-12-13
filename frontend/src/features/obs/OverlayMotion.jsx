import { useId } from "react";
import { ArtWindow, Star } from "./OverlayParts.jsx";
import "./obs-css/obs.motion.css";

export function Stardust({w,h,particles=12}) {
  // Fixed positions keep the sky continuous across score updates.
  return <g className="obs-motion" aria-hidden="true">
    {Array.from({length:particles},(_,i)=>{
      const x=(.05+(i*137%211)/235)*w;
      const y=(.18+(i*73%107)/118)*h;
      const warm=i%3!==1;
      return <g key={i} transform={`translate(${x} ${y})`}>
        <g className="obs-mote" style={{"--start":-(i*1.71%5)+"s","--period":5+i%4+"s"}}>
          {i%4===0 ? <>
            <circle r="16" fill={warm?"url(#sunlight)":"url(#frost)"}/>
            <Star x={0} y={0} size={7} fill={warm?"#fff2bc":"#ddfaff"}/>
          </> : <circle r={1.4+i%3*.5} fill={warm?"#ffe59d":"#c0eeff"}/>}
        </g>
      </g>;
    })}
  </g>;
}

export function HologramDefs() {
  return <defs>
    <linearGradient id="obs-prism">
      <stop stopColor="#907aff" stopOpacity="0"/>
      <stop offset=".29" stopColor="#ab86ff" stopOpacity=".26"/>
      <stop offset=".48" stopColor="#7ceaff" stopOpacity=".32"/>
      <stop offset=".51" stopColor="#edffff" stopOpacity=".63"/>
      <stop offset=".55" stopColor="#66fff4" stopOpacity=".25"/>
      <stop offset="1" stopColor="#84ddff" stopOpacity="0"/>
    </linearGradient>
    <pattern id="obs-scan" width="100" height="3" patternUnits="userSpaceOnUse">
      <path d="M0 .5H100" stroke="#abffff" strokeWidth=".65"/>
    </pattern>
  </defs>;
}

function Hologram() {
  return <>
    <rect width="100" height="100" fill="url(#obs-scan)" className="obs-scanlines"/>
    <g className="obs-hologram">
      <g transform="skewX(-22)">
        <rect width="65" height="100" fill="url(#obs-prism)"/>
        <path d="M17 0V100M45 0V100M49 0V100" stroke="#adfaff" strokeWidth=".7" opacity=".45"/>
      </g>
    </g>
  </>;
}

function Glitch({source}) {
  const id=useId();
  return <g className="obs-glitch">
    <defs>
      <clipPath id={id+"-a"}>
        <path d="M0 19H79V22H0ZM22 23H94V24H22ZM4 68H100V73H4ZM54 81H96V82H54Z"/>
      </clipPath>
      <clipPath id={id+"-b"}>
        <path d="M12 31H98V35H12ZM0 36H65V37H0ZM15 76H88V78H15Z"/>
      </clipPath>
    </defs>
    <g className="obs-slice" clipPath={`url(#${id}-a)`}>
      <use href={source}/>
      <path d="M9 21.5H47M67 23.5H94M4 68.6H31M79 72H98M56 81.5H87" stroke="#64faff"/>
    </g>
    <g className="obs-slice obs-slice-echo" clipPath={`url(#${id}-b)`}>
      <use href={source}/>
      <path d="M17 31.5H30M57 34.5H89M1 36.5H23M53 77.4H86" stroke="#ff5365"/>
    </g>
  </g>;
}

function Ripple({source}) {
  const clip=useId();
  return <g transform="translate(16 84)">
    <clipPath id={clip}>
      <circle r="122" className="obs-wavefront"/>
    </clipPath>
    <g className="obs-refraction" clipPath={`url(#${clip})`}>
      <use href={source} transform="scale(1.035) translate(-16 -84)"/>
    </g>
    <g className="obs-wavefront" fill="none">
      <circle r="122" stroke="#a4f6ff" strokeWidth="5" opacity=".15"/>
      <circle r="122" stroke="#e5ffff" strokeWidth="1.2"/>
      <circle r="115" stroke="#ffdf9b" opacity=".6"/>
    </g>
  </g>;
}

// Map the clipped art to a 100 × 100 space for the effects. Reuse the
// original pixels for slices and refraction without loading another image.
export function PortraitWindow({game,bounds,outline = undefined,radius = undefined,children,foreground = undefined}) {
  const id=useId();
  const [x,y,w,h]=bounds;
  return <ArtWindow {...{bounds,outline,radius}}>
    <g id={id}>{children}</g>
    {game==="gi" ? <g transform={`translate(${x} ${y})`}><Stardust w={w} h={h}/></g> :
      <g className="obs-motion" aria-hidden="true" transform={`translate(${x} ${y}) scale(${w/100} ${h/100})`}>
        {game==="hsr" ? <Hologram/> : <>
          <defs>
            <use id={id+"-sample"} href={`#${id}`} transform={`scale(${100/w} ${100/h}) translate(${-x} ${-y})`}/>
          </defs>
          {game==="zzz" ? <Glitch source={`#${id}-sample`}/> : <Ripple source={`#${id}-sample`}/>}
        </>}
      </g>}
    {foreground}
  </ArtWindow>;
}
