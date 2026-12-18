// Use the displayed rate, matching the existing High Luck threshold.
export function giLuckTier(rate) {
  if (!Number.isFinite(rate) || rate <= 70 || rate > 100) return undefined;
  return rate === 100 ? 'heavenly' : rate >= 85 ? 'divine' : 'blessing';
}
