import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GI_BOTTOM, GI_BOTTOM_RADIUS, roundedArchPath, polygonPath, insetPolygon, hsrPanelPoints, wwPanelPoints, wwPortraitPoints, wwGearPoints, WW_SKEW, WW_GEAR_GAP, giBadgeSparkles, GI_BADGE_SPARKLE_PATH, giEquipmentFrame, COLUMN_PAIR, COLUMN_SPACING, columnLayout } from './compactColumnGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const geometry={cx:72,cy:72,radius:66,bottom:GI_BOTTOM,corner:GI_BOTTOM_RADIUS};

test('GI column arch has concentric top and bottom corner arcs, and unchanged portrait baseline',()=>{
  assert.equal(GI_BOTTOM,134);
  assert.equal(roundedArchPath(geometry),'M14 134A8 8 0 0 1 6 126V72A66 66 0 0 1 138 72V126A8 8 0 0 1 130 134Z');
  assert.equal(roundedArchPath(geometry,4),'M14 130A4 4 0 0 1 10 126V72A62 62 0 0 1 134 72V126A4 4 0 0 1 130 130Z');
});

for(const game of ['hsr','ww']) for(const gear of [false,true]) {
  test(`${game} ${gear?'with':'without'} equipment: frame edges have exact 4-unit perpendicular inset`,()=>{
    const w=gear?252:144;
    const outer=game==='hsr'?hsrPanelPoints(w):wwPanelPoints(w,gear);
    const inner=insetPolygon(outer,4);
    assert.equal(inner.length,outer.length);
    for(let i=0;i<outer.length;i++) {
      const j=(i+1)%outer.length;
      const [x,y]=outer[i], [nx,ny]=outer[j];
      const dx=nx-x,dy=ny-y,len=Math.hypot(dx,dy);
      for(const [ix,iy] of [inner[i],inner[j]]) near((dx*(iy-y)-dy*(ix-x))/len,4);
    }
    assert.ok(polygonPath(inner).endsWith('Z'));
    assert.ok(inner.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=w));
  });
}

test('WuWa portrait and both equipment diagonals share a slope and fixed gap',()=>{
  const [,pTop,pBottom]=wwPortraitPoints();
  const [gLeftTop,gRightTop,gRightBottom,gLeftBottom]=wwGearPoints();
  const slope=([x,y],[a,b])=>(a-x)/(b-y);
  near(slope(pTop,pBottom),-WW_SKEW);
  near(slope(gLeftTop,gLeftBottom),-WW_SKEW);
  near(slope(gRightTop,gRightBottom),-WW_SKEW);
  for(const [x,y] of [gLeftTop,gLeftBottom]) near(x-(pTop[0]-(y-pTop[1])*WW_SKEW),WW_GEAR_GAP);
});


test('GI compact column badge sparkles share an exact radius and one symmetric shape',()=>{
  const points=giBadgeSparkles(44,44);
  assert.equal(points.length,4);
  assert.deepEqual(points.map(p=>p.angle),[0,90,180,270]);
  for(const {x,y} of points) near(Math.hypot(x-22,y-22),21.35);
  assert.equal(GI_BADGE_SPARKLE_PATH,'M0 -5C.18 -1.35 1.35 -.18 5 0C1.35 .18 .18 1.35 0 5C-.18 1.35 -1.35 .18 -5 0C-1.35 -.18 -.18 -1.35 0 -5Z');
});

test('GI character and equipment sparkle extents fit within compact column viewBox and row pitch',()=>{
  // 5-unit path radius, 1.10 shadow scale; V7 uses the reduced row pitch and padding.
  const extent=5*1.10;
  for(const [originX,originY,pairW] of [[95,99,144],[151-COLUMN_PAIR.gi.gearShift+52,24+75,COLUMN_PAIR.gi.width]]) {
    for(const {x,y} of giBadgeSparkles(44,44)) {
      assert.ok(originX+x-extent>=-COLUMN_SPACING.padding);
      assert.ok(originX+x+extent<=pairW+COLUMN_SPACING.padding);
      assert.ok(originY+y-extent>=0);
      assert.ok(originY+y+extent<COLUMN_PAIR.gi.pitch);
    }
  }
});

 test('GI sparkle straddles rim and remains outside inner ring at its center',()=>{
  const r=22, inner=r-4.5, outer=r+1;
  for(const {x,y} of giBadgeSparkles(44,44)) {
    const anchor=Math.hypot(x-r,y-r);
    assert.ok(anchor<r && anchor>inner);
    assert.ok(anchor+5>outer && anchor-5<inner);
  }
});


test('GI column weapon frame shrinks symmetrically with fixed inner inset; horizontal stays unchanged',()=>{
  const old=giEquipmentFrame(false), compact=giEquipmentFrame(true);
  assert.deepEqual(old,{outer:{x:1,y:1,width:98,height:109},inner:{x:5,y:5,width:90,height:101}});
  assert.deepEqual(compact,{outer:{x:9,y:10,width:82,height:91},inner:{x:13,y:14,width:74,height:83}});
  for(const frame of [old.outer,compact.outer]) {
    assert.equal(frame.x+frame.width/2,50);
    assert.equal(frame.y+frame.height/2,55.5);
  }
});

for(const game of ['gi','hsr','zzz','ww']) {
  test(`${game} V7: packed columns fit all mixed rows and stats with unchanged stat scale`,()=>{
    const fields=[{key:'win'},{key:'lose'},{key:'rate'},{key:'double'},{key:'status'}];
    const entries=[{width:144},{width:COLUMN_PAIR[game].width},{width:144}];
    const l=columnLayout(game,fields,entries);
    const statH=game==='zzz'?74:78;
    assert.deepEqual(l.statBlocks.map(b=>b.y),[0,statH+5,2*(statH+5),3*(statH+5),4*(statH+5)]);
    assert.equal(l.statScale,.72);
    assert.equal(l.statWidth,240);
    near(l.pairX-l.padding-l.statsW,8);
    near(l.width-l.pairX-l.pairW,10);
    assert.ok(l.width<172.8+252+14+28);
    assert.ok(l.height<3*154+2*10+28);
    const top=game==='gi'?-2:game==='zzz'?-1:0;
    const bottom=game==='gi'?149:144;
    assert.ok(l.pitch+top-bottom>=5);
    assert.ok(l.padding+top>=0);
    assert.ok(l.padding+2*l.pitch+bottom<l.height);
    for(const entry of entries) assert.ok((l.pairW-entry.width)/2>=0);
  });
  test(`${game} V7: empty, stats-only and roster-only layouts reserve no phantom gap`,()=>{
    const empty=columnLayout(game,[],[]);
    assert.equal(empty.width,80); assert.equal(empty.height,80);
    const stats=columnLayout(game,[{key:'status'}],[]);
    near(stats.width,240*.72+20); assert.equal(stats.pairW,0);
    const roster=columnLayout(game,[],[{width:144}]);
    assert.equal(roster.width,164); assert.equal(roster.pairX,10);
  });
}

test('V7 gear changes are translations, retaining WuWa equipment polygon size',()=>{
  const points=wwGearPoints();
  near(points[1][0]-points[0][0],245-(137-(28-8)*WW_SKEW+8));
  near(points[0][0],137-(28-8)*WW_SKEW+5);
  assert.equal(COLUMN_PAIR.zzz.gearShift,0);
});
