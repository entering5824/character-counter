export function animateCounter(node, decreasing = false) {
  if (!node.closest('[data-obs-animate="1"]') ||
      !node.closest('[data-connection-state="live"]') ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const light = Boolean(node.closest('[data-light="true"]'));
  const game = node.closest("[data-game]")?.dataset.game;
  const shift = decreasing ? "-.18em" : ".18em";
  const from = game === "zzz" ? shift + " 0" : "0 " + shift;
  const glow = {gi:"#ffda80",hsr:"#79eaff",zzz:"#ff8c23",ww:"#87ffe3"}[game];
  return node.animate([
    { translate: from, opacity: .7 },
    { translate: "0 0", opacity: 1, textShadow: light ? "none" : "0 0 .18em " + glow, offset: .52 },
    { translate: "0 0", opacity: 1 },
  ], {duration: light ? 200 : game === "zzz" ? 220 : 300, easing: "ease-out"});
}
