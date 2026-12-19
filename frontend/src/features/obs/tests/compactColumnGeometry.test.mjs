import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLUMN_PAIR, columnLayout } from '../layouts/compactColumnGeometry.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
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
