import hsr from "../assets/hsr-stats.png";
import zzz from "../assets/zzz-stats.png";
import ww from "../assets/ww-stats.png";

// Native sprite coordinates. The columns use different portrait scales.
export const statPanels = {
  hsr: { src:hsr, width:476, height:287, scale:.4, x:10, top:21,
    columns:[129,347], row:123, rate:228, size:77, limit:167, ink:"#f7e5bd",
    wells:[["#211f45","#363b7b"],["#2b2858","#34376f"],["#2b3b64","#2b4169"]] },
  zzz: { src:zzz, width:369, height:300, scale:1.24, x:-95, top:30,
    columns:[104,265], row:134, rate:232, size:84, limit:132, ink:"#fff6e7",
    wells:[["#18181a","#19191b"],["#18181a","#19191b"],["#19191b","#171819"]] },
  ww: { src:ww, width:460, height:359, scale:1.065, x:-138, top:13,
    columns:[130,329], row:158, rate:273, size:83, limit:160, ink:"#e4e4e4",
    wells:[["#1f2127","#1b1e23"],["#1b1e22","#181b1f"],["#15181d","#15181d"]] },
};
