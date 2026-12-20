import {test} from 'node:test';
import assert from 'node:assert/strict';
import {giLuckTier} from '../games/gi/giLuck.js';
test('GI luck thresholds match displayed rate',()=>{
  for(const [rate,tier] of [[0,undefined],[70,undefined],[71,'blessing'],[84,'blessing'],[85,'divine'],[99,'divine'],[100,'heavenly'],[101,undefined],[NaN,undefined],[null,undefined]]) assert.equal(giLuckTier(rate),tier);
});
