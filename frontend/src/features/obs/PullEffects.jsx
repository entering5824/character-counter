import { useEffect, useRef } from "react";

import { Star } from "./OverlayParts.jsx";

function Beat({game,w,h,index}) {
  const x = w*(.32+.18*index);
  const y = Math.min(35,h*.22);
  if (game==="ww") return <g data-beat="" opacity="0">
    <image className="cc-tacet" href="/obs-art/tacet-stars.svg" x={w/2-140} y={h-28} width="280" height="26" preserveAspectRatio="none"/>
    <path d={`M28 ${h-12}H${w/2-126}M${w/2+126} ${h-12}H${w-28}`}/>
  </g>;
  if (game==="gi") return <g data-beat="" opacity="0">
    <path d={`M${x-220} 9l105 12 115 -12 115 12 105 -12`}/>
    {[-115,0,115].map(dx=><Star key={dx} x={x+dx} y={dx?21:12} size={dx?9:14} fill="#fff4cc"/>)}
  </g>;
  if (game==="hsr") return <g data-beat="" opacity="0">
    <path d={`M0 10h${w*.47}l22 12H${w}M0 ${h-12}H${w}`} strokeWidth="4"/>
    <path d={`M15 17H${w*.43}M${w*.56} ${h-19}H${w}`} stroke="#e7caff"/>
  </g>;
  return <g data-beat="" opacity="0">
    {[0,w].map(edge=><path key={edge} transform={`translate(${edge} 0) scale(${edge?-1:1} 1)`}
      d={`M85 9H28L9 28V${y+16}M9 ${h-y-16}V${h-28}l19 19H85`} strokeWidth="9"/>)}
    <path d={`M${x-140} 12h95l20 -6 13 18 16 -20 16 13 12 -5h108`} strokeWidth="5"/>
  </g>;
}

function clear(player) {
  player.queue.length = 0;
  for (const animation of player.animations) {
    animation.onfinish = null;
    animation.cancel();
  }
  player.animations.length = 0;
}

function playNext(layer, player, light) {
  const { queue, animations } = player;
  animations.length = 0;
  const kind = queue[0];
  if (!kind) return;
  const triple = kind === "noBa";
  const duration = light ? 650 : triple ? 1450 : 1200;
  const badge = layer.ownerSVGElement.querySelector(`[data-pull="${kind}"]`);
  function play(element, frames, timing = {}) {
    if (element) animations.push(element.animate(frames, { duration, easing: "ease-out", ...timing }));
  }
  play(layer, [{ opacity: 0 }, { opacity: light ? .65 : 1, offset: .12 }, {opacity:light?.38:.9,offset:.68}, { opacity: 0 }]);
  if (!light) {
    play(badge?.querySelector("text"), [
      { transform: "scale(1.32)", opacity: .3 },
      { transform: "scale(.94)", opacity: 1, offset: .1 },
      { transform: "scale(1)", offset: .18 },
      { transform: "scale(1)" },
    ]);
    const beats = triple ? [.10,.29,.48] : [.12,.39];
    const game = layer.ownerSVGElement.dataset.game;
    const start = {gi:"translateY(-14px)",hsr:"translateX(-55%)",zzz:"scale(.92)",ww:"scale(.42,.1)"};
    beats.forEach((offset,i)=>{
      const beat = layer.querySelectorAll("[data-beat]")[i];
      play(beat, [
        {opacity:0,transform:start[game]},
        {opacity:1,transform:"none",offset:.38},
        {opacity:0,transform:game==="hsr"?"translateX(52%)":game==="ww"?"scale(1.2,.6)":"none"},
      ], {delay:duration*offset,duration:duration*.48});
    });
  }
  animations[0].onfinish = () => {
    queue.shift();
    playNext(layer, player, light);
  };
}

export default function PullEffects({ game, w, h, scores, light }) {
  const layer = useRef(null);
  const player = useRef({ queue: [], animations: [] });
  const { noDoi = 0, noBa = 0 } = scores;
  const previous = useRef({ noDoi, noBa });

  useEffect(() => {
    const current = player.current;
    return () => clear(current);
  }, [light]);

  useEffect(() => {
    const before = previous.current;
    previous.current = { noDoi, noBa };
    const pending = player.current.queue;
    if (noDoi < before.noDoi || noBa < before.noBa) {
      clear(player.current);
      return;
    }
    const idle = !pending.length;
    // Bound the delay when multiple increments arrive in a single poll.
    for (let i = 0; i < Math.min(4, noBa - before.noBa); i++) pending.splice(idle ? 0 : 1, 0, "noBa");
    for (let i = 0; i < Math.min(4, noDoi - before.noDoi); i++) pending.push("noDoi");
    pending.splice(4);
    if (idle) playNext(layer.current, player.current, light);
  }, [noDoi, noBa, light]);

  return <g ref={layer} opacity="0" pointerEvents="none" aria-hidden="true"
    fill="none" stroke="var(--signal)" strokeWidth="3" strokeLinecap="round">
    <rect x="5" y="5" width={w-10} height={h-10} rx="14" opacity=".48"/>
    {!light && [0,1,2].map(index=><Beat key={index} {...{game,w,h,index}}/>)}
  </g>;
}
