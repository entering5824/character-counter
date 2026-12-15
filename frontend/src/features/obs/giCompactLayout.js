// GI Compact Columns V3.3. Source geometry uses native SVG units.
// Keep the original portrait arch and scale the complete gear frame uniformly.
export const GI_V3 = Object.freeze({
  padding: 12, gap: 4, statWidth: 160, statScale: 1.05, statGap: 6,
  pairScale: .78, portraitWidth: 144, gearX: 145, gearScale: .90, gearY: 35,
  pairWidth: 244, badgeY: 105, badgeSize: 36, portraitBadgeX: 102, gearBadgeX: 198,
  rowTop: -2, rowBottom: 148, pitch: 156,
});

export function giRateFraction(value) {
  if (value == null || typeof value === 'string' && !/^\s*\d+(?:\.\d+)?\s*%?\s*$/.test(value)) return null;
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : null;
}

// RATE is secondary; missing data remains neutral rather than appearing as a loss.
export function giRateTone(value) {
  const fraction = giRateFraction(value);
  return fraction === null ? 'neutral' : fraction < .5 ? 'low' : fraction < .7 ? 'mid' : 'high';
}

export function giCompactLayout(fields, entries) {
  const g = GI_V3;
  const rate = fields.find(f => f.key === 'rate');
  const outcome = fields.filter(f => f.key === 'win' || f.key === 'lose');
  const extras = fields.filter(f => !['rate', 'win', 'lose', 'status'].includes(f.key));
  const status = fields.filter(f => f.key === 'status');
  const groups = [];
  if (outcome.length) groups.push({kind: 'outcome', fields: rate ? [...outcome, rate] : outcome, h: rate ? 90 : 70});
  else if (rate) groups.push({kind: 'rate', fields: [rate], h: 44});
  if (extras.length) groups.push({kind: 'extras', fields: extras, h: 16 + extras.length * 28});
  for (const field of status) groups.push({kind: 'status', fields: [field], h: 44});
  let y = 0;
  const blocks = groups.map(group => { const block = {...group, y}; y += group.h + g.statGap; return block; });
  const statsW = blocks.length ? g.statWidth * g.statScale : 0;
  const statsH = blocks.length ? (y - g.statGap) * g.statScale : 0;
  const widths = entries.map(e => (e.gear ? g.pairWidth : g.portraitWidth) * g.pairScale);
  const pairW = widths.length ? Math.max(...widths) : 0;
  const pairH = entries.length ? ((entries.length - 1) * g.pitch + g.rowBottom - g.rowTop) * g.pairScale : 0;
  const contentH = Math.max(statsH, pairH);
  const pairX = g.padding + statsW + (statsW && pairW ? g.gap : 0);
  return {blocks, statsW, statsH, pairW, pairH, pairX, widths,
    statsY: g.padding,
    pairY: g.padding - g.rowTop * g.pairScale,
    width: Math.max(80, 2*g.padding + statsW + pairW + (statsW && pairW ? g.gap : 0)),
    height: Math.max(80, 2*g.padding + contentH),
  };
}
