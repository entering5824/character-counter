export const WW_GEAR_GAP = 5;

// Compact-columns spacing only. Keep artwork and counter source sizes fixed.
export const COLUMN_SPACING = Object.freeze({padding:10, gap:8, statGap:5, statScale:.72, statWidth:240});
export const COLUMN_PAIR = Object.freeze({
  gi: Object.freeze({width:246, pitch:156, gearShift:6}),
  hsr: Object.freeze({width:246, pitch:152, gearShift:6}),
  zzz: Object.freeze({width:252, pitch:152, gearShift:0}),
  ww: Object.freeze({width:249, pitch:152, gearShift:8-WW_GEAR_GAP}),
});
export function columnLayout(game, fields, entries) {
  const {padding,gap,statGap,statScale,statWidth}=COLUMN_SPACING;
  const {pitch}=COLUMN_PAIR[game]??COLUMN_PAIR.gi;
  const statsW=fields.length?statWidth*statScale:0;
  const pairW=entries.length?Math.max(...entries.map(e=>e.width)):0;
  let statsY=0;
  const statBlocks=fields.map(field=>{
    const y=statsY;
    statsY+=(field.key==='status'?58:game==='zzz'?74:78)+statGap;
    return {field,y};
  });
  const statsH=fields.length?(statsY-statGap)*statScale:0;
  // Include actual painted row bounds (badge and crown), not the old 154-unit cell.
  const pairH=entries.length?(entries.length-1)*pitch+(game==='gi'?151:146):0;
  const pairX=padding+statsW+(statsW&&pairW?gap:0);
  return {padding,statScale,statWidth,statBlocks,statsW,pairW,pitch,pairX,
    width:Math.max(80,statsW+pairW+(statsW&&pairW?gap:0)+2*padding),
    height:Math.max(80,Math.max(statsH,pairH)+2*padding)};
}
