import { useState } from "react";
import { ArrowRight, ChartNoAxesCombined, Gamepad2, Radio, Sparkles } from "lucide-react";
import { GAMES, GAME_IDS } from "../../../../shared/games/ids.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { language } from "../../shared/i18n/language.js";
import DemoOverlay from "../auth/DemoOverlay.jsx";
import "./landing.css";

const COPY = {
  vi: {
    login: "Đăng nhập", title: "Ghi mỗi lần quay.", accent: "Biết rõ tỷ lệ thắng.",
    lead: "Character Counter lưu kết quả gacha, theo dõi tỷ lệ thắng và đưa số liệu lên livestream bằng overlay OBS.",
    cta: "Tạo tài khoản", how: "Xem cách dùng", sample: "Số liệu minh họa",
    featuresTitle: "Dành cho người chơi và streamer",
    features: [["Ghi kết quả", "Lưu lại từng kết quả gacha ngay khi vừa quay."], ["Theo dõi tỷ lệ", "Xem số lần thắng, thua và tỷ lệ thắng của bạn."], ["Overlay OBS", "Cho người xem theo dõi số liệu ngay trên stream."]],
    stepsTitle: "Bắt đầu trong ba bước", steps: ["Tạo tài khoản", "Chọn game và ghi kết quả", "Thêm overlay vào OBS"],
    closing: "Lần quay tiếp theo, hãy ghi lại.", games: "Hỗ trợ bốn trò chơi", rate: "Tỷ lệ thắng", demo: "Thử demo", win: "+1 Thắng", loss: "+1 Thua", undo: "Hoàn tác",
  },
  en: {
    login: "Log in", title: "Record every pull.", accent: "Know your win rate.",
    lead: "Character Counter saves your gacha results, tracks your win rate and puts the numbers on stream with an OBS overlay.",
    cta: "Create account", how: "See how it works", sample: "Sample data",
    featuresTitle: "Built for players and streamers",
    features: [["Record results", "Save each gacha result as soon as you pull."], ["Track your rate", "See your wins, losses and win rate."], ["OBS overlay", "Let viewers follow your numbers on stream."]],
    stepsTitle: "Start in three steps", steps: ["Create an account", "Pick a game and record results", "Add the overlay to OBS"],
    closing: "Record your next pull.", games: "Four games supported", rate: "Win rate", demo: "Live demo", win: "+1 Win", loss: "+1 Loss", undo: "Undo",
  },
};

const icons = [Gamepad2, ChartNoAxesCombined, Radio];

export default function LandingPage({ suffix, children }) {
  const vi = language === "vi";
  const t = COPY[vi ? "vi" : "en"];
  const [game, setGame] = useState("gi");
  const [results, setResults] = useState([]);
  const addedWins = results.filter(result => result === "win").length;
  const wins = 24 + addedWins;
  const losses = 16 + results.length - addedWins;

  return <div className="cc-landing" lang={vi ? "vi" : "en"}>
    <header><div>
      <a className="landing-brand" href={"/" + suffix}><Sparkles/>Character Counter</a>
      <a className="landing-stats" href={"/showcase" + suffix}>{vi ? "Cộng đồng" : "Community"}</a>
      <LanguageSwitch/>
      <a className="landing-login" href={"/login" + suffix}>{t.login}</a>
    </div></header>
    <main>
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span/>{t.games}</div>
          <h1>{t.title}<br/><span>{t.accent}</span></h1>
          <p>{t.lead}</p>
          <div className="landing-actions"><a href={"/register" + suffix}>{t.cta}<ArrowRight size={17}/></a><a href="#how-it-works">{t.how}</a></div>
          <div className="landing-game-list">{GAME_IDS.map(id => <button type="button" key={id} aria-pressed={game === id} onClick={() => setGame(id)}>{GAMES[id].label}</button>)}</div>
        </div>
        <div className="landing-preview-wrap">
          <div className="landing-preview-top"><span><i/>{t.demo}</span><strong>{GAMES[game].label}</strong></div>
          <div className="landing-preview-stage">
            <DemoOverlay bundled game={game} win={wins} lose={losses} paused={false}/>

          </div>
          <div className="landing-preview-controls">
            <span>{t.sample}</span>
            {["win", "loss"].map(result => (
              <button key={result} type="button" onClick={() => setResults(previous => [...previous, result])}>
                {t[result]}
              </button>
            ))}
            <button type="button" disabled={!results.length}
              onClick={() => setResults(previous => previous.slice(0, -1))}>{t.undo}</button>
          </div>
        </div>
      </section>
      <section className="landing-content-section"><div className="landing-section-heading"><span>{vi ? "MỌI THỨ BẠN CẦN" : "EVERYTHING YOU NEED"}</span><h2>{t.featuresTitle}</h2></div><div className="landing-feature-grid">{t.features.map(([name, text], index) => { const Icon = icons[index]; return <article key={name}><div className="landing-crop" aria-hidden="true"><DemoOverlay bundled game={GAME_IDS[index]} win={12} lose={4} paused/></div><Icon aria-hidden="true"/><h3>{name}</h3><p>{text}</p></article>; })}</div></section>
      <section className="landing-content-section" id="how-it-works"><div className="landing-section-heading"><span>{vi ? "THIẾT LẬP THẬT NHANH" : "A QUICK SETUP"}</span><h2>{t.stepsTitle}</h2></div><ol className="landing-three-steps">{t.steps.map((step, index) => <li key={step}><span>0{index + 1}</span><h3>{step}</h3></li>)}</ol>
        <div className="landing-setup">
          <a href="https://obsproject.com/kb/browser-source" target="_blank" rel="noreferrer">
            <img loading="lazy" src="/demo/obs-browser-properties.png" alt={vi ? "Thuộc tính nguồn trình duyệt trong OBS Studio" : "OBS Studio Browser Source properties"}/>
            OBS Studio · Browser Source ↗
          </a>
          <p className="landing-instructions">{vi ? "Trong OBS Studio, chọn Nguồn → + → Trình duyệt. Dán liên kết từ Công cụ và đặt kích thước 1920 × 1080." : "In OBS Studio, choose Sources → + → Browser. Paste the link from Tools and set the size to 1920 × 1080."}</p>
        </div>
      </section>
      <section className="landing-reel">
        {GAME_IDS.map(id => <figure key={id}>
          <DemoOverlay bundled game={id} win={12} lose={4} paused/>
          <figcaption>{GAMES[id].label}</figcaption>
        </figure>)}
      </section>
      <section className="landing-closing"><h2>{t.closing}</h2><a href={"/register" + suffix}>{t.cta}<ArrowRight size={17}/></a></section>
      <footer>{children}</footer>
    </main>
  </div>;
}
