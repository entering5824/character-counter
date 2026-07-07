export function initSentry() {
  return { enabled: false };
}

export function captureException() {}

export async function flushSentry() {
  return true;
}
