import "./obs-css/awakened.css";

const materials = {
  gi: {
    stage: ["#243c61", "#101d35", "#1c2c49"],
    enamel: "#182c49",
    engraving: "M0 22Q12 21 22 0Q32 21 44 22Q32 23 22 44Q12 23 0 22ZM22 8V36M8 22H36",
    grain: "#d3b888", size: 44, grainOpacity: .08,
    edge: ["#94704a", "#fff0c9", "#806044", "#e2bd85"],
    dial: ["#354d76", "#172a47", "#0a1428"],
    angle: [0, 1],
  },
  hsr: {
    stage: ["#171929", "#0c1020", "#272f54"],
    enamel: "#232b44",
    engraving: "M-24 24 24-24M-18 30 30-18M0 48 48 0M6 54 54 6M14 14h6M32 38h6",
    grain: "#91a5d0", size: 48, grainOpacity: .24,
    edge: ["#585b83", "#cbddec", "#7778ae", "#bda6da"],
    dial: ["#49476a", "#282b4b", "#191f35"],
    angle: [1, 0],
  },
  zzz: {
    stage: ["#282b23", "#111412", "#242822"],
    enamel: "#272b26",
    engraving: "M0 0h22v11H0Zm22 11h22v11H22ZM0 22h22v11H0Zm22 11h22v11H22Z",
    grain: "#a6ab93", size: 44, grainOpacity: .09,
    edge: ["#555c4e", "#c2c7a8", "#5c6151", "#858a75"],
    dial: ["#edf078", "#c2cb46", "#a4ae37"],
    angle: [1, 1],
  },
  ww: {
    stage: ["#46555a", "#17292e", "#253a3d"],
    enamel: "#263c3d",
    engraving: "M-12 10Q0 4 12 10T36 10 60 10M-12 19Q0 13 12 19T36 19 60 19M-12 28Q0 22 12 28T36 28 60 28",
    grain: "#acd4c4", size: 48, grainOpacity: .22,
    edge: ["#607c77", "#e1e9d8", "#7c9c92", "#c4d8c7"],
    dial: ["#d6e1cf", "#a7bfb0", "#718e86"],
    angle: [0, 1],
  },
};

export default function AwakenedMaterials({game}) {
  const {stage,enamel,engraving,grain,size,grainOpacity,edge,dial,angle} = materials[game];
  return <defs>
    <linearGradient id="obs-awakened-stage" x1="0" y1="0" x2=".85" y2="1">
      {stage.map((color,i)=><stop key={color} offset={i/2} stopColor={color}/>)}
    </linearGradient>
    <pattern id="obs-awakened-face" width={size} height={size} patternUnits="userSpaceOnUse">
      <rect width={size} height={size} fill={enamel}/>
      <path d={engraving} fill={game==="zzz"?grain:"none"} stroke={game==="zzz"?"none":grain}
        strokeWidth=".8" opacity={grainOpacity}/>
    </pattern>
    <linearGradient id="obs-awakened-edge" x1="0" y1="0" x2={angle[0]} y2={angle[1]}>
      {edge.map((color,i)=><stop key={color} className={i===1?"obs-awakened-specular":undefined}
        offset={[0,.26,.69,1][i]} stopColor={color}/>)}
    </linearGradient>
    <linearGradient id="obs-awakened-dial" x1="0" y1="0" x2="0" y2="1">
      {dial.map((color,i)=><stop key={color} offset={i/2} stopColor={color}/>)}
    </linearGradient>
  </defs>;
}
