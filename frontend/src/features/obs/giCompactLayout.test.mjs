import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GI_V3 as g, giCompactLayout, giRateFraction, giRateTone} from './giCompactLayout.js';
const fields=[{key:'win',value:12},{key:'lose',value:15},{key:'rate',value:'44%'},{key:'noDoi',value:2},{key:'noBa',value:4},{key:'blas',value:3},{key:'status',label:'RECONNECTING'}];
test('rate and related stats grouped with each original field retained once',()=>{
  const l=giCompactLayout(fields,[]);
  assert.deepEqual(l.blocks.map(b=>b.kind),['outcome','extras','status']);
  assert.deepEqual(l.blocks.flatMap(b=>b.fields.map(f=>f.key)).sort(),fields.map(f=>f.key).sort());
});
test('rate progress accepts percentages, no fabricated data for unavailable rate',()=>{
  for(const [value,want] of [['44%',.44],['0%',0],['100%',1],['—',null],[null,null],['invalid',null],[150,1]]) assert.equal(giRateFraction(value),want);
});
test('all field subsets, mixed equipment patterns and 0–8 rows fit and top-align',()=>{
  let cases=0;
  for(let mask=0;mask<128;mask++) for(let n=0;n<=8;n++) for(let gearMask=0;gearMask<2**n;gearMask++){
    const f=fields.filter((_,i)=>mask&(1<<i));
    const entries=Array.from({length:n},(_,i)=>({gear:gearMask&(1<<i)?{id:`gear-${i}`} : null}));
    const l=giCompactLayout(f,entries);
    assert.ok(l.width>=80&&l.height>=80);
    assert.ok(l.statsY>=g.padding&&l.statsY+l.statsH<=l.height-g.padding+1e-8);
    if(n){
      assert.ok(l.pairY+g.rowTop*g.pairScale>=g.padding-1e-8);
      assert.ok(l.pairY+((n-1)*g.pitch+g.rowBottom)*g.pairScale<=l.height-g.padding+1e-8);
      assert.ok(l.pairX+l.pairW<=l.width-g.padding+1e-8);
      for(const w of l.widths) assert.ok((l.pairW-w)/2>=0);
    }
    assert.ok(Math.abs(l.pairX-g.padding-l.statsW-(l.statsW&&l.pairW?g.gap:0))<1e-8);
    if(n&&f.length) assert.ok(Math.abs(l.statsY-(l.pairY+g.rowTop*g.pairScale))<1e-8);
    cases++;
  }
  assert.equal(cases,65408);
});
test('corner badges overlap their own frames but not adjacent rows or tiles',()=>{
  const portraitBottom=134+1.25;
  const gearBottom=g.gearY+110*g.gearScale+1;
  const sparkleExtent=5.5-.65;
  assert.ok(g.badgeY<Math.min(portraitBottom,gearBottom));
  assert.ok(g.badgeY+g.badgeSize>Math.max(portraitBottom,gearBottom));
  assert.ok(g.portraitBadgeX+g.badgeSize+sparkleExtent+1<g.gearX);
  assert.ok(g.badgeY+g.badgeSize+sparkleExtent<=g.rowBottom);
  assert.ok(g.pitch+g.rowTop>g.rowBottom);
  assert.ok(g.gearX+99*g.gearScale+1<g.pairWidth);
  assert.ok(g.gearBadgeX+g.badgeSize+sparkleExtent<g.pairWidth);
  assert.ok(g.portraitBadgeX+g.badgeSize+sparkleExtent<g.gearBadgeX-sparkleExtent);
  assert.ok(g.statWidth*g.statScale/(g.pairWidth*g.pairScale)>.85);
});

test('rate is a secondary line within outcome; standalone fallback remains compact',()=>{
  const [win,lose,rate]=fields;
  assert.equal(giCompactLayout([win,lose,rate],[]).blocks[0].h,90);
  assert.equal(giCompactLayout([win,lose],[]).blocks[0].h,70);
  const alone=giCompactLayout([rate],[]).blocks;
  assert.equal(alone.length,1);
  assert.equal(alone[0].kind,'rate');
  assert.equal(alone[0].h,44);
  assert.equal(giCompactLayout([win,rate],[]).blocks[0].fields.length,2);
});

test('rate colors preserve missing values and exact thresholds',()=>{
  for(const [value,tone] of [['—','neutral'],[null,'neutral'],['0%','low'],['49%','low'],['50%','mid'],['69%','mid'],['70%','high'],['100%','high']]) assert.equal(giRateTone(value),tone);
});
