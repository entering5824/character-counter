import test from 'node:test';
import assert from 'node:assert/strict';
import { createCounterService } from './service.mjs';
import { scoreView } from '../read/read-model.mjs';
import { customKey, customOperation, readCustomCounters } from '../../../../shared/counters/customCounters.js';

function fixture() {
  const records=new Map();
  const key=(u,g,c)=>`${u}:${g}:${c}`;
  const received = new Set();
  const scores={
    acknowledged: async (_scope, mutation) => received.has(mutation),
    async ensure(u,g,c){if(!records.has(key(u,g,c)))records.set(key(u,g,c),{game:g,revision:0,summary:{},characterScores:{},equipmentScores:{},history:{standard:[],limited:[]}});},
    async find(u,g,c){return structuredClone(records.get(key(u,g,c)));},
    async compareAndSwap({userId,game,counterId,revision},update,{clientMutationId}){
      const doc=records.get(key(userId,game,counterId));
      if(!doc||doc.revision!==revision)return null;
      for(const [path,value] of Object.entries(update.$set)) {
        const parts=path.split('.');let target=doc;
        for(const part of parts.slice(0,-1)) target=target[part]??={};
        target[parts.at(-1)]=structuredClone(value);
      }
      if(clientMutationId) received.add(clientMutationId);
      doc.revision++;return structuredClone(doc);
    }
  };
  return {scores,service:createCounterService({scores,characters:{async findActive(){throw new Error('custom mutation must not access catalog');}}})};
}
for(const game of ['gi','hsr','zzz','ww'])test(`${game}: custom zero persists, count is isolated, rename preserves ID and reset preserves name`,async()=>{
  const {service}=fixture(), scope={userId:'alice',game};
  const create=customOperation('create','abc','X4'), count=customKey({id:'abc',label:'X4'});
  const first=await service.mutate({...scope,key:create,delta:1,clientMutationId:'create'});
  assert.deepEqual(readCustomCounters(scoreView(first,[]).scores),[{id:'abc',label:'X4',value:0}]);
  await service.mutate({...scope,key:count,delta:4,clientMutationId:'inc'});
  await service.mutate({...scope,key:count,delta:4,clientMutationId:'inc'}); // retry
  await service.mutate({...scope,key:customOperation('rename','abc','X5'),delta:1,clientMutationId:'rename'});
  const saved=await service.mutate({...scope,key:count,delta:1,clientMutationId:'old-label'});
  assert.deepEqual(saved.customCounters,[{id:'abc',label:'X5',value:5}]);
  assert.deepEqual(saved.characterScores,{}); assert.deepEqual(saved.equipmentScores,{}); assert.deepEqual(saved.history,{standard:[],limited:[]});
  const snapshot=await service.patchMain({...scope,scores:{win:3}});
  assert.equal(snapshot.customCounters[0].value,5);
  const reset=await service.reset({...scope,scope:'all',expectedRevision:snapshot.revision,clientMutationId:'reset'});
  assert.deepEqual(reset.customCounters,[{id:'abc',label:'X5',value:0}]);
  const removed=await service.mutate({...scope,key:customOperation('delete','abc',undefined),delta:1});
  assert.deepEqual(removed.customCounters,[]);
  await assert.rejects(service.mutate({...scope,key:count,delta:1}),{status:404});
  const other=await service.getOrCreate({userId:'bob',game});assert.equal(other.customCounters,undefined);
});
test('server validates limits, labels, duplicate names and stale count',async()=>{
  const {service}=fixture(), scope={userId:'alice',game:'gi'};
  const create=(id,label)=>service.mutate({...scope,key:customOperation('create',id,label),delta:1});
  for(let i=0;i<5;i++)await create('id'+i,'X'+(i+4));
  await assert.rejects(create('six','X9'),{status:400});
  await assert.rejects(create('dup','X4'),{status:400});
  await assert.rejects(create('bad','WIN'),{status:400});
  await assert.rejects(create('bad','<SCRIPT>'),{status:400});
  const bounded=await service.mutate({...scope,key:'custom:id0:X4',delta:200000});assert.equal(bounded.customCounters[0].value,99999);
  const zero=await service.mutate({...scope,key:'custom:id0:X4',delta:-200000});assert.equal(zero.customCounters[0].value,0);
  const separate=await service.getOrCreate({userId:'alice',game:'hsr'});assert.equal(separate.customCounters,undefined);
});

test('concurrent increments preserve both updates through revision CAS', async()=>{
  const {service}=fixture(), scope={userId:'alice',game:'gi'};
  await service.mutate({...scope,key:'custom-create:race:X4',delta:1});
  await Promise.all([service.mutate({...scope,key:'custom:race:X4',delta:2,clientMutationId:'a'}),service.mutate({...scope,key:'custom:race:X4',delta:3,clientMutationId:'b'})]);
  const current=await service.getOrCreate(scope);assert.equal(current.customCounters[0].value,5);
});
