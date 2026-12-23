import { lazy, Suspense, memo, useCallback, useEffect, useState } from "react";
import { translate as t } from "../../shared/i18n/language.js";
import Card from "@/shared/components/Card.jsx";
import { getGameAccentStyle } from "@/shared/lib/games/ui.js";
import ProjectLinks from "../public/ProjectLinks.jsx";

import "./auth-stage.css";

const DemoOverlay = lazy(() => import("./DemoOverlay.jsx"));
const games = ["GI", "HSR", "ZZZ", "WW"];
const motion = "(prefers-reduced-motion: reduce)";

function tilt(event) {
  if (event.pointerType !== "mouse" || window.matchMedia(motion).matches) return;
  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .5;
  target.style.transform = `perspective(850px) rotateX(${-y*8}deg) rotateY(${x*8}deg)`;
}

const Showcase = memo(
  /** @param {{ paused: boolean, toggle: () => void }} props */
  function Showcase({ paused, toggle }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
      const timer = setTimeout(() => setReady(true), 1500);
      return () => clearTimeout(timer);
    }, []);
    const [tick, setTick] = useState(0);
    useEffect(() => {
      if (paused || !ready) return;
      const timer = setInterval(() => {
        if (!document.hidden) setTick(n => (n + 1) % (games.length * 6));
      }, 1900);
      return () => clearInterval(timer);
    }, [paused, ready]);
    const index = Math.floor(tick / 6);
    const step = tick % 6;
    const loss = 4 + index + Math.floor((step + 1) / 4);
    const win = 16 + 4 * index + step - loss;
    return <section className="cc-showcase" data-game={games[index]} style={getGameAccentStyle(games[index].toLowerCase())} aria-label="Overlay OBS">
      <div className="cc-demo-title">
        <i aria-hidden="true"/>Overlay OBS
        <button type="button" onClick={toggle} data-paused={paused} aria-label={paused ? t("Phát demo") : t("Tạm dừng demo")}>
          <span aria-hidden="true">▶</span><span aria-hidden="true">Ⅱ</span>
        </button>
      </div>
      <div className="cc-demo-games">
        {games.map((game, i) => <button key={game} type="button" aria-pressed={index === i}
          onClick={() => { setReady(true); setTick(i * 6); }}>{game}</button>)}
      </div>
      <div className="cc-demo-preview" data-obs-animate={paused ? "0" : "1"} onPointerMove={paused ? undefined : tilt}
        onPointerLeave={event => event.currentTarget.style.transform = ""}>
        <Suspense fallback={<div className="cc-auth-skeleton" aria-label={t("Đang tải…")} role="status"/>}>
          {ready ? <DemoOverlay game={games[index].toLowerCase()} win={win} lose={loss} paused={paused}/> : <div className="cc-auth-skeleton" aria-busy="true"/>}
        </Suspense>
      </div>
    </section>;
  });

export default function AuthStage({ children }) {
  const [paused, setPaused] = useState(() => window.matchMedia(motion).matches);
  useEffect(() => {
    const preference = window.matchMedia(motion);
    const pauseDemo = () => { if (preference.matches) setPaused(true); };
    preference.addEventListener("change", pauseDemo);
    return () => preference.removeEventListener("change", pauseDemo);
  }, []);
  const toggle = useCallback(() => setPaused(value => !value), []);
  return <div className="cc-auth-shell app-canvas min-h-screen px-6 py-8 text-white max-sm:px-4"
    data-paused={paused}>
    <div className="cc-auth-layout">
      <Card className="cc-auth-card cc-auth-card--form w-full max-w-[470px] p-8">
        {children}

      </Card>
      <Showcase paused={paused} toggle={toggle}/>
    </div>
    <details className="auth-info"><summary>{t("Thông tin dự án")}</summary><ProjectLinks/></details>
  </div>;
}
