import { Art, ArtWindow, Label } from "./OverlayParts.jsx";
import { characterKey } from "./obsPresentation.js";

const themes = {
  gi:  { accent: "#ffe1a0", ink: "#162b43", radius: 26 },
  hsr: { accent: "#bddfff", ink: "#191b42", radius: 9 },
  zzz: { accent: "#ffab42", ink: "#191817", radius: 5 },
  ww:  { accent: "#92ffe0", ink: "#102c30", radius: 17 },
};

const rowHeight = 62;

// Each item includes its equipment. Divide equal-sized groups evenly so
// twelve pairs form three rows of four instead of five, five and two.
function wrapGroup(items, capacity) {
  const rows = [];
  let remaining = items.reduce((sum, item) => sum + item.width, 0);
  for (let start = 0; start < items.length;) {
    const target = remaining / Math.ceil(remaining / capacity);
    let end = start;
    let width = 0;
    while (end < items.length && (!width || width + items[end].width <= capacity)) {
      const next = items[end].width;
      if (width && width + next/2 > target) break;
      width += next;
      end++;
    }
    rows.push({ items: items.slice(start, end), width });
    remaining -= width;
    start = end;
  }
  return rows;
}

function arrange(limited, standard, headerHeight) {
  const total = [...limited, ...standard].reduce((sum, item) => sum + item.width, 0);
  const target = 2.2;
  const ideal = Math.sqrt(total * rowHeight * target) + headerHeight * target / 2;
  let best;
  // Try nearby row widths and prefer a landscape shape with little empty space.
  for (let capacity = 300; capacity <= Math.max(330, ideal * 1.5); capacity += 10) {
    const rows = [...wrapGroup(limited, capacity), ...wrapGroup(standard, capacity)];
    const width = Math.max(headerHeight ? 316 : 100, ...rows.map(row => row.width)) + 8;
    const height = headerHeight + rows.length * rowHeight + 4;
    const score = Math.abs(Math.log(width / height / target)) + (width * rows.length - total) / width * .2;
    if (!best || score < best.score) best = { rows, width, height, score };
  }
  return best;
}

function Summary({ game, scores, rate, fields, width }) {
  const { accent, ink, radius } = themes[game];
  const pitch = (width-6)/fields.length;
  return <g className="obs-summary" transform="translate(0 4)">
    <rect width={width} height="44" rx={radius} fill={ink} fillOpacity=".84" stroke={accent} strokeOpacity=".75"/>
    {fields.map(([key, label], i) => {
      const value = key === "rate" ? (rate == null ? "—" : rate + "%") : scores[key] ?? 0;
      return <g key={key} transform={`translate(${3+i*pitch} 0)`}>
        {i > 0 && <path d="M0 10V34" stroke={accent} opacity=".34"/>}
        <Label center x={pitch/2} y={key === "status" ? 26 : 14} size={12} max={pitch-8}
          fill={key === "lose" ? "#ffb6ae" : accent}>{label}</Label>
        {key !== "status" && <Label center counter data-stat={key} x={pitch/2} y={37}
          size={23} max={pitch-8} fill="white">{value}</Label>}
      </g>;
    })}
  </g>;
}

function Portrait({ game, item, count, size, x, equipment = false, standard = false }) {
  const { accent, ink, radius } = themes[game];
  const edge = standard ? "#b59bff" : accent;
  const badge = Math.min(size, Math.max(22, String(count).length * 10 + 7));
  const top = (50-size)/2;
  return <g data-equipment={equipment ? item.id : undefined} transform={`translate(${x} ${top})`}>
    <rect width={size} height={size} rx={radius} fill={ink} fillOpacity=".8" stroke={edge} strokeWidth="2"/>
    <ArtWindow bounds={[1,1,size-2,size-2]} radius={radius}>
      <Art game={game} item={item} catalogOnly={Boolean(item.image && !item.alternate && !equipment)}
        box={[0,0,size,size]} fit={equipment ? "xMidYMid meet" : "xMidYMin slice"}/>
    </ArtWindow>
    <g transform={`translate(${size+10-badge} ${36-top})`}>
      <rect width={badge} height="20" rx="7" fill={ink} stroke={edge}/>
      <Label center counter x={badge/2} y={16} size={18} max={badge-5} fill="white">{count}</Label>
    </g>
  </g>;
}

export default function CompactOverlay({ game, limited, standard, scores, resolveEquipment, options, rate, status, connection, description }) {
  const fields = [];
  if (options.stats) fields.push(["win", "WIN"], ["lose", "LOSS"], ["rate", "RATE"]);
  if (scores.noDoi > 0) fields.push(["noDoi", "×2"]);
  if (scores.noBa > 0) fields.push(["noBa", "×3"]);
  if (game === "gi" && scores.blas > 0) fields.push(["blas", "BLAS"]);
  if (status !== "LIVE") fields.push(["status", status]);

  const featured = limited.map(item => {
    const gear = options.engines && resolveEquipment(item);
    return { item, gear, width: gear?.id ? 116 : 60 };
  });
  const regular = standard.map(item => ({ item, standard: true, width: 50 }));
  const headerHeight = fields.length ? 54 : 0;
  const { rows, width, height } = arrange(featured, regular, headerHeight);
  const summaryWidth = Math.min(width - 10, fields.length * 112);
  return <div className="obs-page" data-obs-game={game} data-light={options.light} data-connection={connection}>
    <svg className="obs-widget" data-layout="compact" aria-label={description} viewBox={`0 0 ${width} ${height}`}
      style={{ filter: "drop-shadow(0 1px 1px #0009)" }}>
      {fields.length > 0 && <g transform={`translate(${(width-summaryWidth)/2} 0)`}>
        <Summary game={game} scores={scores} rate={rate} fields={fields} width={summaryWidth}/>
      </g>}
      {rows.map((row, index) => {
        let x = (width-row.width)/2;
        const y = headerHeight + index*rowHeight + 2;
        return <g key={index} className="obs-roster-row" transform={`translate(0 ${y})`}>
          {row.items.map(entry => {
            const { item, gear, standard: regularPool } = entry;
            const key = characterKey(item);
            const left = x;
            x += entry.width;
            return <g key={key} className={regularPool ? "obs-standard" : "obs-limited"} transform={`translate(${left} 0)`}>
              <Portrait game={game} item={item} count={scores[key] ?? 0} size={regularPool ? 36 : 44} x={0} standard={regularPool}/>
              {gear?.id && <Portrait game={game} item={gear} count={scores["eq:"+gear.id] ?? 0} size={40} x={57} equipment/>}
            </g>;
          })}
        </g>;
      })}
    </svg>
  </div>;
}
