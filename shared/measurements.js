export const measurementLabels = [
  "landing", "demo", "register_click", "register_view", "registered",
  ...["LCP", "INP", "CLS"].flatMap(name =>
    ["good", "needs-improvement", "poor"].map(rating => name + "_" + rating)),
];
