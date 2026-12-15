// Keep multi-pull visibility consistent across every OBS layout.
export function getVisiblePulls(game, scores) {
  const fields = [["noDoi", "DOUBLE"], ["noBa", "TRIPLE"]];
  if (game === "gi") fields.push(["blas", "BLAS"]);
  return fields.filter(([key]) => Number(scores[key]) >= 1)
    .map(([key, label]) => ({ key, label, value: scores[key] }));
}

export function multiPullWidth(count) {
  return Math.min(count, 2) * 235;
}
