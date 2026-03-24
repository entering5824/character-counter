import { useEffect, useState } from "react";
import App from "./App";
import { pingHealth } from "./lib/stateApi.js";

export default function AppBootstrap() {
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const wake = async () => {
      try {
        await pingHealth();
        if (!cancelled) setReady(true);
      } catch {
        if (!cancelled) {
          setTimeout(() => setAttempt((v) => v + 1), 1200);
        }
      }
    };
    wake();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (!ready) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#0f0f10] text-white/85">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-5 py-4 text-sm font-bold">
          Waking server...
        </div>
      </div>
    );
  }

  return <App />;
}
