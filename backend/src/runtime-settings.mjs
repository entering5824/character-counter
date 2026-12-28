// Keep deployment checks and startup on the same defaults and bounds.
export function registrationSpikeThreshold(value) {
  const threshold = Number(value || 50);
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 200) {
    throw new Error("Invalid REGISTRATION_SPIKE_THRESHOLD");
  }
  return threshold;
}
