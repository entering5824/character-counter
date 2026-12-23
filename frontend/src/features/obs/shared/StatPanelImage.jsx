import { statPanels } from "./columnStatPanels.js";

// Trace the ZZZ metal casing in the sprite's native 369 × 300 coordinates.
// Exclude stray edge pixels before stretching the trim for a wide strip.
export default function StatPanelImage({ game, id }) {
  const { src, width, height } = statPanels[game];
  const clip = id + "-casing";
  return <g id={id}>
    {game === "zzz" && <clipPath id={clip}>
      <path d="M28 1H87L96 11H273L282 1H341L368 28V97L362 104V197L368 204V272L341 299H281L272 289H97L87 299H27L1 272V204L7 197V104L1 97V27Z"/>
    </clipPath>}
    <image href={src} width={width} height={height} clipPath={game === "zzz" ? `url(#${clip})` : undefined}/>
  </g>;
}
