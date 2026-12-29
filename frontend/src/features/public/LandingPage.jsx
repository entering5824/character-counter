import { measureLanding, measureOnce } from "../../shared/lib/measurements.js";
import { registrationClosed } from "../../shared/api/authApi.js";
import { SELECTED_GAME_STORAGE_KEY } from "@/shared/config/storage.js";
import { useGame } from "../../shared/lib/games/GameContext.jsx";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Monitor, Sparkles, Undo2 } from "lucide-react";
import { GAMES, GAME_IDS } from "../../../../shared/games/ids.js";
import { origin, publicCopy } from "../../../../shared/publicPages.js";
import { contact } from "../../shared/i18n/resources/policies.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { language } from "../../shared/i18n/language.js";
import { buildObsPath } from "../obs/core/obsUrl.js";
import DemoOverlay from "../auth/DemoOverlay.jsx";
import "./landing.css";

const vi = language === "vi";
const t = (vn, en) => vi ? vn : en;
const copy = publicCopy(language);
const closed = registrationClosed();
const startLabel = closed ? t("Vọc thử bộ đếm", "Take it for a spin") : copy.start;
const features = t("Kit có gì", "The kit");
const guide = t("Setup OBS", "OBS setup");
const names = {
  gi: [["Furina", "Splendor of Tranquil Waters"], ["Arlecchino", "Crimson Moon’s Semblance"]],
  hsr: [["Acheron", "Along the Passing Shore"], ["Aventurine", "Inherently Unjust Destiny"]],
  zzz: [["Miyabi", "Hailstorm Shrine"], ["Ellen", "Deep Sea Visitor"]],
  ww: [["Shorekeeper", "Stellar Symphony"], ["Camellya", "Red Spring"]],
};

function Heading({ label, children }) {
  return <div className="landing-section-heading"><span>{label}</span><h2>{children}</h2></div>;
}

function Preview({ game, register, rememberGame }) {
  const [target, setTarget] = useState(0);
  const [history, setHistory] = useState([]);
  function increment(value) {
    setHistory(h => [...h, value]);
    measureOnce("demo");
  }
  const counts = [0, 1].map(i => 12 + history.filter(value => value === i).length);
  const wins = counts[0] + counts[1];
  const losses = 16 + history.filter(value => value === -1).length;
  const rate = Math.round(wins * 100 / (wins + losses));
  const selected = names[game][target][0];
  return <div className="landing-preview-wrap">
    <div className="landing-preview-top"><span><i/>{t("Chạy thử bộ đếm", "Trial run")}</span><strong>{GAMES[game].label}</strong></div>
    <div className="landing-preview-stage" inert aria-hidden="true">
      <DemoOverlay game={game} win={wins} lose={losses} characterCounts={counts} paused={false}/>
    </div>
    <div className="landing-summary" role="status" aria-live="polite" aria-atomic="true">
      {wins} {t("lần ăn", "wins")} · {losses} {t("lần lệch", "losses")} · {t("Tỷ lệ ăn 50/50", "50/50 win rate")} <b>{rate}%</b>
    </div>
    <div className="landing-targets" role="group" aria-label={t("Chọn nhân vật vừa ăn 50/50", "Pick who just won the 50/50")}>
      {names[game].map(([name, gear], i) => <button type="button" key={name} aria-pressed={i === target} onClick={() => setTarget(i)}>
        <span>{name} ×{counts[i]} {i === target && <Check size={15}/>}</span><small>{gear} ×{2-i}</small>
      </button>)}
    </div>
    <div className="landing-preview-controls">
      <button type="button" onClick={() => increment(target)}>+1 {t("Ăn", "Win")} · {selected}</button>
      <button type="button" onClick={() => increment(-1)}>+1 {t("Lệch", "Loss")}</button>
      <button type="button" disabled={!history.length} onClick={() => setHistory(h => h.slice(0,-1))}><Undo2 size={15}/>{t("Hoàn tác", "Undo")}</button>
    </div>
    {!closed && history.length > 0 && <a className="landing-save" href={register} onClick={rememberGame}>{t("Chốt luôn bộ đếm free cho", "Lock in your free counter for")} {GAMES[game].label} →</a>}
    <p>{t("Bấm thẻ là đổi nhân vật. Trang bị đếm riêng, không dính gì tới 50/50 đâu nha anh em.", "Tap a card to swap characters. Gear is counted on its own and never touches your 50/50.")}</p>
  </div>;
}

function Features() {
  const cards = [
    [t("Mỗi em một bộ đếm", "Every unit gets a count"), t("Bao nhiêu bản sao, bao nhiêu đồ trấn, ghi rõ từng em. Đang hype bấm lộn thì Hoàn tác một phát là xong.", "Log dupes and gear separately. Fat-fingered it mid-hype? Hit Undo and you’re good."),
      <div key="counter"><img src="/obs-art/gi/furina.png" alt="" loading="lazy" width="54" height="54"/> Furina <b>×12</b></div>],
    [t("Soi nhân phẩm 50/50", "Check your 50/50 luck"), t("Ăn hay lệch, tỷ lệ nhảy ngay sau mỗi kết quả. 24 lần ăn, 16 lần lệch nghĩa là anh em đang ăn 60% số kèo 50/50.", "W or L, the rate updates after every result. 24 wins and 16 losses means you won 60% of your 50/50s."),
      <div key="rate"><span>24 {t("lần ăn", "wins")} · 16 {t("lần lệch", "losses")}</span><b>60%</b></div>],
    [t("Chat thấy ngay trên sóng", "Chat sees it live"), t("Dán link vào OBS đúng một lần. Anh em đổi số trên bảng đếm là chat thấy kết quả mới liền.", "Add your link to OBS once. Change a number on the dashboard and chat sees the new result."),
      <div key="stream"><Monitor/> OBS <ArrowRight/><b>LIVE</b></div>],
  ];
  return <section className="landing-section" id="features">
    <Heading label={features}>{t("Roll xong là lên sóng", "From pull to stream")}</Heading>
    <div className="landing-grid">{cards.map(([title, text, visual], i) => <article key={i}>
      <div className="landing-visual" aria-hidden="true">{visual}</div><h3>{title}</h3><p>{text}</p>
    </article>)}</div>
  </section>;
}

function Setup({ game, suffix }) {
  const url = origin + buildObsPath(game, { owner: "demo" }, { layout: "compact-columns" });
  return <section className="landing-section" id="how-it-works">
    <Heading label={guide}>{copy.guide}</Heading>
    <ol className="landing-grid">
      <li><b>01</b><h3>{t("Chọn game tủ", "Pick your game")}</h3><p>{copy.steps[0]} {t("Game nào sổ nấy, khỏi lẫn số.", "Every game keeps its own counts.")}</p></li>
      <li><b>02</b><h3>{t("Copy link overlay", "Grab the link")}</h3><p>{copy.steps[1]}</p></li>
      <li><b>03</b><h3>{t("Gắn vào OBS", "Drop it into OBS")}</h3><p>{t("Mở OBS Studio, chọn Nguồn (Sources) → + → Trình duyệt (Browser). Dán link của mình vào ô URL rồi nhập đúng kích thước bên dưới.", "In OBS Studio, choose Sources → + → Browser. Paste your link into the URL field and punch in the size below.")}</p></li>
    </ol>
    <div className="landing-settings">
      <h3>{t("Bước 3 · Thuộc tính nguồn Trình duyệt", "Step 3 · Browser Source properties")}</h3>
      <dl><div><dt>{t("URL mẫu · nhớ thay bằng link của mình", "Sample URL · swap in your own link")}</dt><dd>{url}</dd></div>
        <div><dt>{t("Rộng (Width)", "Width")}</dt><dd>1920 px</dd></div><div><dt>{t("Cao (Height)", "Height")}</dt><dd>1080 px</dd></div></dl>
      <p>{copy.steps[3]}</p>
      <p><a href={"/guides/obs-overlay" + suffix}>{t("OBS trắng trơn hoặc số đứng hình? Cứu ở đây", "Blank or frozen overlay? Fix it here")}</a></p>
      <p><a href={"/guides/custom-counters" + suffix}>{copy.pages["/guides/custom-counters"][0]}</a></p>
    </div>
  </section>;
}

function GalleryPreview({ game }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(() => !window.IntersectionObserver);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "320px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <div className="landing-gallery-art" ref={ref} inert aria-hidden="true">
    {ready && <DemoOverlay game={game} win={12} lose={4} paused/>}
  </div>;
}

function HeaderActions({ login, register, rememberGame, suffix }) {
  const [layout, setLayout] = useState(headerLayout);
  useEffect(() => {
    const queries = ["(max-width:620px)", "(max-width:1060px)"].map(query => window.matchMedia(query));
    const update = () => setLayout(headerLayout());
    queries.forEach(query => query.addEventListener("change", update));
    update();
    return () => queries.forEach(query => query.removeEventListener("change", update));
  }, []);
  const nav = <nav key="nav"><a href="#features">{features}</a><a href="#how-it-works">{guide}</a><a href={"/showcase"+suffix}>{copy.pages["/showcase"][0]}</a></nav>;
  const languageSwitch = <LanguageSwitch key="language"/>;
  const signIn = <a key="login" className="landing-login" href={login}>{copy.login}</a>;
  const signUp = <a key="register" className="landing-primary" href={register} onClick={rememberGame}>{startLabel}</a>;
  if (layout === "phone") return [languageSwitch, signUp, signIn, nav];
  if (layout === "tablet") return [languageSwitch, signIn, signUp, nav];
  return [nav, languageSwitch, signIn, signUp];
}

function headerLayout() {
  if (window.matchMedia("(max-width:620px)").matches) return "phone";
  return window.matchMedia("(max-width:1060px)").matches ? "tablet" : "desktop";
}

function GameLinks({ suffix }) {
  return <nav className="cc-info-links" aria-label={t("Bộ đếm theo trò chơi", "Game counters")}>
    {GAME_IDS.map(id => <a key={id} href={"/" + GAMES[id].folder + suffix}>{GAMES[id].label}</a>)}
  </nav>;
}

export default function LandingPage({ suffix, children, fixedGame = undefined }) {
  const { gameId, setGameId } = useGame();
  const [game, setGame] = useState(() => {
    if (fixedGame) return fixedGame;
    try { return localStorage.getItem(SELECTED_GAME_STORAGE_KEY) === gameId ? gameId : "gi"; }
    catch { return "gi"; }
  });
  const register = closed ? "#demo" : "/register" + suffix;
  const login = "/login" + suffix;
  useEffect(() => { if (!fixedGame) measureLanding(); }, [fixedGame]);
  const rememberGame = () => {
    if (closed) return;
    setGameId(game);
    measureOnce("register_click");
  };
  return <div className="cc-landing" lang={vi ? "vi" : "en"}>
    <a className="landing-skip" href="#main-content">{t("Bỏ qua điều hướng", "Skip navigation")}</a>
    <header><div>
      <a className="landing-brand" href={"/" + suffix}><Sparkles/>Character Counter</a>
      <HeaderActions login={login} register={register} rememberGame={rememberGame} suffix={suffix}/>
    </div></header>
    <main id="main-content" tabIndex={-1}>
      {fixedGame ? <>
        <section className="landing-hero" id="preview">
          <div className="landing-hero-copy">
            <a className="landing-eyebrow" href={"/" + suffix}>← Character Counter</a>
            <h1>{copy.pages["/" + GAMES[game].folder][0]}</h1>
            <p>{copy.pages["/" + GAMES[game].folder][1]}</p>
            <div className="landing-actions">
              <a className="landing-primary" href={register} onClick={rememberGame}>{startLabel}<ArrowRight size={17}/></a>
              <a href="#features">{t("Cách test", "Run a test")}<ChevronDown size={16}/></a>
            </div>
          </div>
          <div id="demo"><Preview game={game} register={register} rememberGame={rememberGame}/></div>
        </section>
        <section id="features" className="landing-section landing-examples">
          {copy.articles["/" + GAMES[game].folder].map(([heading, text]) =>
            <article key={heading}><h2>{heading}</h2><p>{text}</p></article>)}
          <GameLinks suffix={suffix}/>
        </section>
        <Setup game={game} suffix={suffix}/>
      </> : <>
      <section className="landing-hero" id="preview">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span/>{t("Bộ đếm gacha free · Overlay OBS cho streamer", "Free gacha counter · OBS overlay for streamers")}</div>
          <h1>{vi ? "Ăn hay lệch 50/50?" : "Won or lost the 50/50?"} <br/><span>{vi ? "Đếm hết lên overlay OBS" : "Put it on your OBS overlay"}</span></h1>
          <p>{copy.pages["/"][1]}</p>
          <div className="landing-actions"><a className="landing-primary" href={register} onClick={rememberGame}>{startLabel}<ArrowRight size={17}/></a><a href="#how-it-works">{t("Xem cách setup", "See the setup")}<ChevronDown size={16}/></a></div>
          <fieldset className="landing-game-list"><legend>{t("Chọn game tủ để xem overlay", "Pick your game to preview")}</legend>
            {GAME_IDS.map(id => <button type="button" key={id} aria-pressed={game === id} onClick={() => setGame(id)}>{game === id && <Check size={15}/>}{GAMES[id].label}</button>)}
          </fieldset>
        </div>
        <div id="demo"><Preview key={game} game={game} register={register} rememberGame={rememberGame}/></div>
      </section>
      <Features/>
      <Setup game={game} suffix={suffix}/>
      <section className="landing-section">
        <Heading label={t("Tủ overlay OBS", "Overlay showcase")}>{t("Ngắm overlay từng game", "Check out each game’s look")}</Heading>
        <div className="landing-reel">{GAME_IDS.map(id => <a key={id} href="#demo" onClick={() => setGame(id)}>
          <GalleryPreview game={id}/>
          <strong>{GAMES[id].label}</strong><span>{t("Phóng to test luôn", "Blow it up and try it")} <ArrowRight size={15}/></span>
        </a>)}</div>
      </section>
      <GameLinks suffix={suffix}/>
      </>}
      <section className="landing-section landing-faq">
        <h2>{copy.faq}</h2>
        {copy.answers.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={18}/></summary><p>{answer}</p></details>)}
      </section>
      <section className="landing-closing"><h2>{closed ? t("Cổng đăng ký đang tạm đóng.", "Sign-ups are closed for now.") : t("Lưu sổ 50/50 free, khỏi cãi ăn hay lệch", "Save your 50/50 record for free")}</h2>
        <div className="landing-actions"><a className="landing-primary" href={register} onClick={rememberGame}>{startLabel}<ArrowRight size={17}/></a><a href={login}>{copy.login}</a></div>
      </section>
      <footer>{children}<a href={"mailto:"+contact}>{t("Gặp bug thì réo", "Bug reports and contact")} · {contact}</a>
        <p>© {new Date().getFullYear()} Entering5824 · {t("Dự án độc lập, không liên kết với HoYoverse hoặc Kuro Games.", "Independent project, unaffiliated with HoYoverse or Kuro Games.")}</p>
      </footer>
    </main>
  </div>;
}