import ResultArt from "../../shared/ResultArt.jsx";
import { memo } from "react";
import { rosterGrid } from "../../shared/rosterGrid.js";
import { Art, ArtWindow, Label } from "../../shared/OverlayParts.jsx";
import { characterKey } from "../../core/obsPresentation.js";
import OverlaySignature from "../../shared/OverlaySignature.jsx";
import texture from "../../assets/zzz-column.png";

// Coordinates in the 1120 × 919 reference. Only the outer trim and stickers
// are sampled. The opaque wells keep the sample artwork out of live cards.
const rows = [
  {
    agent: "M418 36H773L770 373H423Z",
    stickers: "M394 73L529 8L582 18L395 109Z M387 284L435 275L441 300L390 314Z M401 333L544 392L499 405L398 360Z",
    engineStickers: "M1033 171L1044 127L1096 109V145Z M792 302L843 310L838 339L792 331Z",
  },
  {
    agent: "M417 34H772V372H420Z",
    stickers: "M385 64L476 42L487 85L393 106Z M704 20L807 57L795 90L692 53Z M381 341L410 315L487 383L466 408Z",
    engineStickers: "M793 314L834 306L843 340L793 350Z M1026 68L1047 44L1111 105L1093 126Z",
  },
];
const engine = "M815 112L845 82H904L912 78H926L931 82H1043L1073 112V343L1044 372H843L815 344Z";
const Trim = memo(TrimView);

function TrimView({ id, outline, offset = 0 }) {
  return <ArtWindow bounds={[0,0,1120,919]} outline={outline}>
    <use href={`#${id}-sheet`} y={-offset}/>
  </ArtWindow>;
}

function Ticket({ id, count, x }) {
  return <g className="zzz-ticket" transform={`translate(${x + 24} 329) rotate(-5) scale(.82)`}><g data-badge-size="">
    <path d="M0 32L30 0H164L145 78L129 94H-10Z" fill="#111" transform="translate(4 5)"/>
    <path d="M0 32L30 0H164L145 78L129 94H-10Z" fill="#eee7da"/>
    <path data-awakened-dial="" d="M5 34L32 5H158L141 76L127 89H-5Z" fill={`url(#${id}-orange)`}/>
    <path d="M5 34L32 5H158L141 76L127 89H-5Z" fill={`url(#${id}-dots)`}/>
    <Label center counter x={76} y={78} size={94} transform={String(count).length === 1 ? "translate(-13.68 0) scale(1.18 1)" : undefined} max={122} paintOrder="stroke" stroke="#100f0e"
      strokeWidth={8} strokeLinejoin="round" fill="#fff6e6">{`×${count}`}</Label>
    {Number(count) === 0 && <path d="M91 61L115 29" stroke="#fff6e6" strokeWidth="9" style={{vectorEffect:"none"}}/>}
  </g></g>;
}

function Card({ id, index, item, count, equipment = false, tightGear = false }) {
  const row = rows[index % 2];
  const outline = equipment ? engine : row.agent;
  const box = equipment ? [818, 93, 252, 266] : [418, 35, 355, 338];
  const offset = (index % 2) * 417;
  const edge = equipment
    ? "M792 44H1119V413H792Z"
    : "M383 0H790V43L794 47L789 165V412H383Z";
  return <ResultArt count={count} className={equipment ? undefined : "obs-limited"} data-equipment={equipment ? item.id : undefined}>
    <Trim {...{id, offset}} outline={edge}/>
    <ArtWindow bounds={box} outline={outline}>
      <path d={outline} fill={`url(#${id}-well)`}/>
      <path d={outline} fill={`url(#${id}-dots)`}/>
      <Art game="zzz" equipment={equipment} item={item} box={equipment ? (tightGear ? [830,122,196,208] : box) : [342,-14,506,483]} fallbackBox={box} catalogOnly={Boolean(!equipment && item.image && !item.alternate)}
        fit={equipment ? "xMidYMid meet" : "xMidYMin slice"}/>
    </ArtWindow>
    <Trim {...{id, offset}} outline={equipment ? row.engineStickers : row.stickers}/>
    {equipment && <Trim {...{id,offset}} outline="M833 98L847 83H897L886 98Z M991 83H1042L1055 98H1002Z M833 355H885L898 369H846Z"/>}
    <Ticket id={id} count={count} x={equipment ? 926 : 606}/>
  </ResultArt>;
}

export const ZzzColumnPair = memo(ZzzColumnPairView);

function ZzzColumnPairView({tightGear=false,weaponOnly=false,id,index,item,gear,count,copies}) {
  return <>
    {!weaponOnly&&<Card {...{id,index,item,count}}/>}
    {gear && <Card {...{id,index,tightGear}} item={gear} equipment count={copies}/>}
  </>;
}

export const ZzzColumnDefs = memo(ZzzColumnDefsView);

function ZzzColumnDefsView({id}) {
  return <defs>
        <image id={`${id}-sheet`} href={texture} width="1120" height="919"/>
        <radialGradient id={`${id}-well`}><stop stopColor="#51202b"/><stop offset="1" stopColor="#19181b"/></radialGradient>
        <linearGradient id={`${id}-orange`} x2=".25" y2="1"><stop stopColor="#ff9226"/><stop offset="1" stopColor="#ef500a"/></linearGradient>
        <pattern id={`${id}-dots`} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="#000" opacity=".17"/>
        </pattern>
      </defs>;
}

export default function ZzzColumns({ id, stats, statsH, entries, scores, rateEffect, connection, description, options, materials }) {
  const hasGear = entries.some(entry => entry.gear);
  const grid = rosterGrid(entries.length, hasGear ? 745 : 435, 417, 12, statsH ? 480 : 0);
  const offsetY = Math.max(0, (grid.rows * 417 - statsH) / 2);
  const left = statsH ? -105 : entries.length ? 375 : 0;
  const width = (entries.length ? (hasGear ? 1120 : 810) : 379) - left + grid.extraWidth;
  const height = Math.max(statsH, grid.rows * 417, 80) + 85;
  return <div className="obs-page" data-obs-game="zzz" data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-game="zzz" data-layout="compact-columns" data-high-luck={rateEffect || undefined}
      data-connection-state={connection} data-roster-count={entries.length} preserveAspectRatio="xMidYMid meet" viewBox={`${left} 0 ${width} ${height}`} role="img" aria-label={description}>
      {materials}
      <ZzzColumnDefs id={id}/>
      <g transform={`translate(0 ${offsetY})`}>{stats}</g>
      <g className="obs-limited-column">{entries.map(({item,gear},index) => {
        const key = characterKey(item);
        return <g key={key} className="compact-pair obs-roster-row" transform={grid.position(index, hasGear && !gear ? 155 : 0)}>
          <ZzzColumnPair {...{id,index,item,gear}} count={scores[key] ?? 0} copies={gear ? scores["eq:"+gear.id] ?? 0 : 0}/>
        </g>;
      })}</g>
      {statsH>0 && <g transform={`translate(-95 ${statsH + offsetY}) scale(2.48)`}>
        <OverlaySignature game="zzz" w={369/2} h={32} centered/>
      </g>}
    </svg>
  </div>;
}
