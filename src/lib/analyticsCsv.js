function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function summaryToCsv(summary) {
  const rows = [["section", "dimension", "value"]];
  for (const item of summary.dailyActiveOwners) {
    rows.push(["daily_active_owners", item.date, item.count]);
  }
  for (const [type, count] of Object.entries(summary.totalEventsByType)) {
    rows.push(["events_by_type", type, count]);
  }
  for (const [game, count] of Object.entries(summary.totalScoreDeltaByGame)) {
    rows.push(["score_delta_by_game", game, count]);
  }
  for (const item of summary.topActiveOwners) {
    rows.push(["top_active_owners", item.owner, item.eventCount]);
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}
