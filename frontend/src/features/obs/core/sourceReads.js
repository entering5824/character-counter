// Share only simultaneous anonymous OBS reads, never a signed-in dashboard response.
// A waiting source falls back to its own request if another browser cannot reply.
export function sourceReads(game,owner){
  if(!owner||!navigator.locks||typeof BroadcastChannel==="undefined")
    return {read:(_signal,fetcher)=>fetcher(),close:()=>{}};
  const name="obs-read-v2:"+JSON.stringify([game,owner]);
  const channel=new BroadcastChannel(name);
  let receive;
  channel.onmessage=({data})=>receive?.(data);
  return {
    close:()=>channel.close(),
    async read(signal,fetcher){
      let reply;
      const joined=new Promise(resolve=>{receive=data=>{reply=data;resolve(data)}});
      try{
        return await navigator.locks.request(name,{signal},async()=>{
          // A release may reach this process just before the channel message.
          if(!reply)await Promise.race([joined,new Promise(resolve=>setTimeout(resolve,30))]);
          if(reply)return reply;
          signal.throwIfAborted();
          const state=await fetcher();
          if(!signal.aborted&&state?.main?.scores&&Array.isArray(state.main.selected)){
            const {scores,selected,poolRevision,characterEquipment,characterWEngines}=state.main;
            channel.postMessage({main:{scores,selected,poolRevision,characterEquipment,characterWEngines}});
          }
          return state;
        });
      }finally{receive=null;}
    }
  };
}
