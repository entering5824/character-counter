export const COMPACT_SIGNATURE_HEIGHT = 24;

const ink = { gi: "#ffe4a6", hsr: "#bfeaff", zzz: "#ffe6b5", ww: "#d5f7eb" };

// The handwritten mark uses paths so it renders independently of the OBS host's fonts.
export default function OverlaySignature({ game, w, h, centered = false }) {
  const scale = Math.min(.43, (w - 28) / 180);
  // The skewed wordmark spans roughly -5 to 175 in local coordinates.
  const anchorX = centered ? w / 2 : w - 20;
  const originX = centered ? 85 : 173;

  return <g className="obs-signature" aria-label="Entering5824" pointerEvents="none"
    transform={`translate(${anchorX} ${h - 8}) scale(${scale}) translate(${-originX} -32) skewX(-15)`}
    stroke={ink[game]} opacity=".9" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 7C32 -4 2 3 8 11Q10 14 19 12C-5 14 4 34 27 16
      M27 13L26 22Q37 4 35 17Q33 26 43 15
      M46 4Q37 34 53 16M39 11L54 9
      M52 18C67 11 54 8 52 17Q51 27 66 15
      M66 13L65 22Q69 10 73 13Q74 17 81 13
      M81 13Q77 29 91 14M82 7L82.5 6
      M91 13L90 22Q101 4 99 17Q97 26 107 15
      M116 14C112 8 102 20 108 22Q111 23 117 13C117 34 101 35 108 27L124 17"/>
    <path d="M139 5L128 6L126 13C141 8 137 25 124 21
      M146 13C134 6 153 0 150 8C148 13 137 15 140 20C144 26 156 19 146 13
      M154 9C159 -1 171 6 154 20L165 20
      M173 5L166 16H178M175 9L174 22"/>
    <path d="M19 28Q52 23 98 25M122 27Q147 24 179 26" strokeWidth="1.3"/>
  </g>;
}
