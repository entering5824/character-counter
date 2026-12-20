import CompactOverlay from "../frontend/src/features/obs/layouts/CompactOverlay.jsx";
import "../frontend/src/features/obs/styles/ObsScreen.css";
import illustrations from "../frontend/src/features/obs/assets/illustrations.json";

function Preview({game, layout, count, engines, stats, missing, connection}) {
  const images = illustrations.filter(key => key.startsWith(game + "/"));
  const art = i => missing ? "/missing.png" : "/obs-art/" + images[i % images.length] + ".png";
  const limited = Array.from({length: count}, (_,i) => ({
    slug: "unit-"+i, name: "Unit "+i, image: art(i),
    equipment: {id:"gear-"+i, slug:"gear-"+i, name:"Gear "+i, image:art(i+count)},
  }));
  const scores = {win:12, lose:4, noDoi:2, "custom:abc:X3":1, "custom:def:X4":3};
  limited.forEach(({slug,equipment},i) => {
    scores[slug]=i+1;
    scores["eq:"+equipment.id]=i+2;
  });
  return <div style={{position:"relative", height:"80vh", background:"#252931"}}>
    <CompactOverlay game={game} limited={limited} standard={layout==="compact" ? [{slug:"standard",image:art(0)}] : []}
      scores={scores} rate={75} connection={connection} status={connection==="live"?"LIVE":"HOLD"}
      description={game+" "+layout} resolveEquipment={item=>item.equipment}
      options={{stats, engines, light:false, limitedOnly:layout!=="compact", columnar:layout==="compact-columns"}}/>
  </div>;
}
export default {
  title: "OBS/Playground", component: Preview,
  args: {game:"gi",layout:"compact-columns",count:4,stats:true,engines:true,missing:false,connection:"live"},
  argTypes: {
    game:{control:"select",options:["gi","hsr","zzz","ww"]},
    layout:{control:"select",options:["compact","compact-limited","compact-columns"]},
    count:{control:{type:"range",min:0,max:32,step:1}},
    connection:{control:"radio",options:["live","stale"]},
  },
};
export const Columns = {};
export const MissingArtwork = {args:{missing:true}};
export const Reconnecting = {args:{connection:"stale"}};
