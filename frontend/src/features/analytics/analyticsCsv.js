function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function summaryToCsv(summary) {
  const rows = [["section", "dimension", "value"]];
  rows.push(["score_snapshots", "count", summary.scoreSnapshotCount]);
  for (const item of summary.dailySnapshotOwners ?? []) rows.push(["daily_snapshot_owners", item.date, item.count]);
  for (const [game, count] of Object.entries(summary.totalScoreByGame ?? {})) rows.push(["score_total_by_game", game, count]);
  for (const item of summary.highestScoreAccounts ?? []) rows.push(["highest_score_accounts", item.owner, item.scoreTotal]);
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}
