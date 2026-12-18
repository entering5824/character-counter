export function animateGiCounter(node) {
  if (document.documentElement.dataset.obsAnimate !== "1" ||
      !node.closest('[data-connection-state="live"]') ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const light = Boolean(node.closest('[data-light="true"]'));
  return node.animate([
    {opacity: 1},
    {opacity: light ? .84 : .68, offset: .24},
    {opacity: 1},
  ], {duration: light ? 200 : 460, easing: "ease-out"});
}
