// Source-space geometry for Compact Columns only. All points wind clockwise
// in SVG coordinates; positive inset moves each edge toward the interior.
export const WW_SKEW = 22 / 121;
export const GI_BOTTOM = 134;
export const GI_BOTTOM_RADIUS = 8;

export function polygonPath(points) {
  return points.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join('')+'Z';
}

export function insetPolygon(points, inset) {
  const edges = points.map(([x,y],i)=>{
    const [nx,ny]=points[(i+1)%points.length];
    const dx=nx-x,dy=ny-y,len=Math.hypot(dx,dy);
    const a=-dy/len,b=dx/len;
    return {a,b,c:a*x+b*y+inset};
  });
  return edges.map((curr,i)=>{
    const prev=edges[(i+edges.length-1)%edges.length];
    const det=prev.a*curr.b-curr.a*prev.b;
    if(Math.abs(det)<1e-9) throw new Error('Adjacent frame edges must not be collinear');
    return [(prev.c*curr.b-curr.c*prev.b)/det,(prev.a*curr.c-curr.a*prev.c)/det];
  });
}

export function roundedArchPath({cx,cy,radius,bottom,corner}, inset=0) {
  const r=radius-inset,l=cx-r,right=cx+r,b=bottom-inset,c=Math.max(0,corner-inset);
  const leftCorner=c?`A${c} ${c} 0 0 1 ${l} ${b-c}`:"";
  const rightCorner=c?`A${c} ${c} 0 0 1 ${right-c} ${b}`:"";
  return `M${l+c} ${b}${leftCorner}V${cy}A${r} ${r} 0 0 1 ${right} ${cy}V${b-c}${rightCorner}Z`;
}

export function hsrPanelPoints(w) {
  return [[10,20],[w-10,20],[w,30],[w,126],[w-10,136],[10,136],[0,126],[0,30]];
}

export function wwPanelPoints(w,gear) {
  return gear?[[10,1],[129,1],[141,13],[w-10,13],[w,24],[w,125],[w-10,135],[10,135],[0,125],[0,11]]:
    [[10,1],[w-10,1],[w,11],[w,125],[w-10,135],[10,135],[0,125],[0,11]];
}

// The portrait's right edge and both equipment diagonals share one slope.
export const wwPortraitRight = y => 137-(y-8)*WW_SKEW;
export const WW_GEAR_GAP = 5;
export function wwPortraitPoints() {
  return [[7,8],[wwPortraitRight(8),8],[wwPortraitRight(129),129],[7,129]];
}
export function wwGearPoints() {
  const left=y=>wwPortraitRight(y)+WW_GEAR_GAP;
  const right=y=>245-(8-WW_GEAR_GAP)-(y-28)*WW_SKEW;
  return [[left(28),28],[right(28),28],[right(117),117],[left(117),117]];
}

// One fourfold-symmetric sparkle, in badge-local source pixels.
export const GI_BADGE_SPARKLE_PATH = "M0 -5C.18 -1.35 1.35 -.18 5 0C1.35 .18 .18 1.35 0 5C-.18 1.35 -1.35 .18 -5 0C-1.35 -.18 -.18 -1.35 0 -5Z";
export function giBadgeSparkles(w,h) {
  const cx=w/2, cy=h/2, r=cy-.65; // Anchor inside the rim, not on its outer edge.
  return [{x:cx,y:cy-r,angle:0},{x:cx+r,y:cy,angle:90},
    {x:cx,y:cy+r,angle:180},{x:cx-r,y:cy,angle:270}];
}

// Shrink the decorative weapon frame only, around its existing center.
// The artwork viewport and counter are independent and remain unchanged.
export function giEquipmentFrame(columnar=false) {
  const outer=columnar?{x:9,y:10,width:82,height:91}:{x:1,y:1,width:98,height:109};
  const inner={x:outer.x+4,y:outer.y+4,width:outer.width-8,height:outer.height-8};
  return {outer,inner};
}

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
