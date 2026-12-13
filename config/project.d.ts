import "react";

declare module "react" {
  interface CSSProperties {
    [variable: `--${string}`]: string | number;
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
  interface Error {
    code?: string | number;
    status?: number;
    details?: unknown;
    payload?: unknown;
  }
}
