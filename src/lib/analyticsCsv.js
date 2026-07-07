function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function summaryToCsv(summary) {
  const rows = [["section", "dimension", "value"]];
  for (const item of summary.dailyActiveOwners) rows.push(["daily_active_owners", item.date, item.count]);
  for (const [type, count] of Object.entries(summary.totalEventsByType)) rows.push(["events_by_type", type, count]);
  for (const [game, count] of Object.entries(summary.totalScoreDeltaByGame)) rows.push(["score_delta_by_game", game, count]);
  for (const item of summary.topActiveOwners) rows.push(["top_active_owners", item.owner, item.eventCount]);
  for (const cohort of summary.retention?.cohorts ?? []) rows.push(["retention", cohort.window, `${cohort.retained}/${cohort.owners} (${cohort.retentionRate}%)`]);
  for (const cohort of summary.retention?.cohortMatrix ?? []) rows.push(["retention_cohort", cohort.cohort, `owners=${cohort.owners}; d1=${cohort.d1Rate}%; d7=${cohort.d7Rate}%; d14=${cohort.d14Rate}%; d30=${cohort.d30Rate}%`]);
  for (const item of summary.moderationSignals ?? []) rows.push(["moderation_signal", item.owner, item.riskScore]);
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}
