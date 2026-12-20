import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeScores, applyScoreDelta } from '../../shared/lib/scoreUtils.js';
import { diffScoreMutations, rebaseScoresWithPendingMutations } from './counterMutationQueue.js';
import { readCustomCounters } from '../../../../shared/counters/customCounters.js';
import { getVisiblePulls } from '../obs/core/obsPulls.js';
import { giCompactLayout } from '../obs/layouts/giCompactLayout.js';
const x3='custom:abc:X3', x5='custom:abc:X5';
test('zero-valued counter creates a queued mutation; renamed count is stable',()=>{
  const before=normalizeScores('gi',{}), created={...before,[x3]:0};
  assert.deepEqual(diffScoreMutations(before,created),[{key:'custom-create:abc:X3',delta:1}]);
  assert.deepEqual(rebaseScoresWithPendingMutations('gi',before,diffScoreMutations(before,created)),created);
  const counted=applyScoreDelta('gi',created,x3,4);
  const renamed={...before,[x5]:4};
  assert.deepEqual(diffScoreMutations(counted,renamed),[{key:'custom-rename:abc:X5',delta:1}]);
  assert.deepEqual(rebaseScoresWithPendingMutations('gi',counted,diffScoreMutations(counted,renamed)),renamed);
  assert.equal(applyScoreDelta('gi',renamed,x3,1)[x5],5);
  assert.deepEqual(counted.standardHistory,[]);assert.deepEqual(counted.limitedHistory,[]);
  assert.deepEqual(rebaseScoresWithPendingMutations('gi',renamed,diffScoreMutations(renamed,before)),before);
  assert.deepEqual(applyScoreDelta('gi',before,x3,1),before);
});
test('OBS only shows positive custom counters on all games, in the same extra group',()=>{
  for(const game of ['gi','hsr','zzz','ww']) {
    const scores=normalizeScores(game,{noDoi:2,[x3]:4,'custom:def:EARLY':0});
    assert.deepEqual(getVisiblePulls(game,scores).map(f=>f.label),['DOUBLE','X3']);
    assert.equal(readCustomCounters(scores).length,2);
  }
  const scores=normalizeScores('gi',{noDoi:1,noBa:1,blas:1,...Object.fromEntries(Array.from({length:5},(_,i)=>[`custom:c${i}:X${i+4}`,i+1]))});
  const fields=getVisiblePulls('gi',scores);
  const l=giCompactLayout(fields,[{gear:true},{gear:true}]);
  assert.equal(l.blocks[0].fields.length,8);
  assert.ok(l.height>=l.statsH+24);
});
