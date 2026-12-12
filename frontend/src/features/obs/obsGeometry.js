export const ZZZ_GEOMETRY = {
  limited: "4,1 42,1 44,5 96,5 99,17 99,86 96,98 5,98 1,84 1,17",
  statistic: "5,2 99,2 99,83 95,98 1,98 1,18",
  equipment: "14,2 85,2 98,15 98,85 86,98 15,98 2,85 2,15",
  counter: "12,2 98,2 98,78 88,98 2,98 2,23",
  standard: "12,1 90,1 99,10 99,89 89,99 11,99 1,89 1,12",
};

export const GI_GEOMETRY = {
  stat: "5,2 94,2 99,17 99,82 94,98 5,98 1,82 1,18",
  featured: "5,1 95,1 99,10 99,89 95,99 5,99 1,89 1,11",
  avatar: "12,1 88,1 99,12 99,88 88,99 12,99 1,88 1,12",
};
export const GI_OUTER_PATH = "M29 3H470L485 11H515L530 3H971L997 29V371L971 397H530L515 389H485L470 397H29L3 371V29Z";

function polygonClip(points) {
  return `polygon(${points.split(" ").map(point => point.split(",").map(value => `${value}%`).join(" ")).join(", ")})`;
}
export const GEOMETRY_STYLES = {
  zzz: Object.fromEntries(["limited", "standard", "equipment"].map(key => [`--zzz-clip-${key}`, polygonClip(ZZZ_GEOMETRY[key])])),
  gi: Object.fromEntries(Object.entries(GI_GEOMETRY).map(([key, points]) => [`--gi-clip-${key}`, polygonClip(points)])),
};

