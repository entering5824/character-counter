import CompactOverlay from "./CompactOverlay.jsx";
import { samples } from "../core/sample.js";
import "../styles/ObsScreen.css";

const equipment = item => item.gear;
const options = { columnar: true, limitedOnly: true, stats: true, engines: true, light: false };

export default function SampleOverlay({ game, counts }) {
  const limited = samples[game];
  const win = counts[0] + counts[1];
  const lose = counts[2];
  const scores = { win, lose, [limited[0].slug]: counts[0], [limited[1].slug]: counts[1] };
  const rate = win ? Math.round(win * 100 / (win + lose)) : 0;
  return <CompactOverlay key={game} game={game} limited={limited} standard={[]}
    resolveEquipment={equipment} scores={scores} rate={rate} options={options}
    status="DEMO" connection="live" description={`${game.toUpperCase()} · WIN ${win} · LOSS ${lose} · RATE ${rate}%`}/>;
}
