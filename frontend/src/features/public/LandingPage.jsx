import { useState } from "react";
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
const features = t("Tính năng", "Features");
const guide = t("Cách dùng", "Setup");
const names = {
  gi: [["Furina", "Splendor of Tranquil Waters"], ["Arlecchino", "Crimson Moon’s Semblance"]],
  hsr: [["Acheron", "Along the Passing Shore"], ["Aventurine", "Inherently Unjust Destiny"]],
  zzz: [["Miyabi", "Hailstorm Shrine"], ["Ellen", "Deep Sea Visitor"]],
  ww: [["Shorekeeper", "Stellar Symphony"], ["Camellya", "Red Spring"]],
};

function Heading({ label, children }) {
  return <div className="landing-section-heading"><span>{label}</span><h2>{children}</h2></div>;
}

function Preview({ game }) {
  const [target, setTarget] = useState(0);
  const [history, setHistory] = useState([]);
  const counts = [0, 1].map(i => 12 + history.filter(value => value === i).length);
  const wins = counts[0] + counts[1];
  const losses = 16 + history.filter(value => value === -1).length;
  const rate = Math.round(wins * 100 / (wins + losses));
  const selected = names[game][target][0];
  return <div className="landing-preview-wrap">
    <div className="landing-preview-top"><span><i/>{t("Thử bộ đếm", "Try the counter")}</span><strong>{GAMES[game].label}</strong></div>
    <div className="landing-preview-stage">
      <DemoOverlay bundled game={game} win={wins} lose={losses} counts={counts} paused={false}/>
    </div>
    <div className="landing-summary" role="status" aria-live="polite">
      {wins} {t("thắng", "wins")} · {losses} {t("thua", "losses")} · {t("Tỷ lệ thắng", "Win rate")} <b>{rate}%</b>
    </div>
    <div className="landing-targets" role="group" aria-label={t("Chọn nhân vật nhận lượt thắng", "Select a character for the win")}>
      {names[game].map(([name, gear], i) => <button type="button" key={name} aria-pressed={i === target} onClick={() => setTarget(i)}>
        <span>{name} ×{counts[i]} {i === target && <Check size={15}/>}</span><small>{gear} ×{2-i}</small>
      </button>)}
    </div>
    <div className="landing-preview-controls">
      <button type="button" onClick={() => setHistory(h => [...h, target])}>+1 {t("Thắng", "Win")} · {selected}</button>
      <button type="button" onClick={() => setHistory(h => [...h, -1])}>+1 {t("Thua", "Loss")}</button>
      <button type="button" disabled={!history.length} onClick={() => setHistory(h => h.slice(0,-1))}><Undo2 size={15}/>{t("Hoàn tác", "Undo")}</button>
    </div>
    <p>{t("Chọn thẻ để đổi nhân vật. Trang bị được đếm riêng, không tính vào 50/50.", "Select a card to change characters. Equipment is counted separately from 50/50 results.")}</p>
  </div>;
}

function Features() {
  const cards = [
    [t("Đếm riêng từng nhân vật", "Count each character"), t("Ghi số bản sao và trang bị đi kèm. Nếu bấm nhầm, bạn có thể hoàn tác ngay.", "Track copies and equipment separately. Undo an accidental click right away."),
      <div key="counter"><img src="/obs-art/gi/furina.png" alt="" width="54" height="54"/> Furina <b>×12</b></div>],
    [t("Theo dõi tỷ lệ 50/50", "Track your 50/50s"), t("Tỷ lệ tự cập nhật sau mỗi kết quả. Với 24 thắng và 16 thua, bạn thắng 60% số lần 50/50.", "Each result updates the rate. With 24 wins and 16 losses, you won 60% of your 50/50s."),
      <div key="rate"><span>24 {t("thắng", "wins")} · 16 {t("thua", "losses")}</span><b>60%</b></div>],
    [t("Cập nhật ngay trên stream", "Keep your stream in sync"), t("Dán liên kết vào OBS một lần. Khi bạn đổi số trên bảng đếm, khán giả sẽ thấy kết quả mới.", "Add your link to OBS once. Your audience sees the new result when you update the dashboard."),
      <div key="stream"><Monitor/> OBS <ArrowRight/><b>LIVE</b></div>],
  ];
  return <section className="landing-section" id="features">
    <Heading label={features}>{t("Từ lượt quay đến màn hình stream", "From pull to stream")}</Heading>
    <div className="landing-grid">{cards.map(([title, text, visual], i) => <article key={i}>
      <div className="landing-visual" aria-hidden="true">{visual}</div><h3>{title}</h3><p>{text}</p>
    </article>)}</div>
  </section>;
}

function Setup({ game }) {
  const url = origin + buildObsPath(game, { owner: "demo" }, { layout: "compact-columns" });
  return <section className="landing-section" id="how-it-works">
    <Heading label={guide}>{copy.guide}</Heading>
    <ol className="landing-grid">
      <li><b>01</b><h3>{t("Chọn trò chơi", "Choose a game")}</h3><p>{copy.steps[0]} {t("Mỗi game có bộ đếm riêng.", "Each game has its own counters.")}</p></li>
      <li><b>02</b><h3>{t("Sao chép liên kết", "Copy the link")}</h3><p>{t("Nhấn một mẫu trong cửa sổ “Chọn overlay OBS” để sao chép. Đã bỏ qua? Mở menu Công cụ trên bảng đếm, chọn mẫu OBS rồi sao chép địa chỉ trang.", "Click a layout in the OBS chooser to copy its link. If you skipped it, open Tools on the dashboard, choose an OBS layout and copy the page address.")}</p></li>
      <li><b>03</b><h3>{t("Thêm nguồn vào OBS", "Add a source in OBS")}</h3><p>{t("Trong OBS Studio, chọn Nguồn (Sources) → + → Trình duyệt (Browser). Dán liên kết của bạn vào ô URL và nhập kích thước bên dưới.", "In OBS Studio, choose Sources → + → Browser. Paste your link in the URL field and enter the dimensions below.")}</p></li>
    </ol>
    <div className="landing-settings">
      <h3>{t("Bước 3 · Thuộc tính nguồn Trình duyệt", "Step 3 · Browser Source properties")}</h3>
      <dl><div><dt>{t("URL mẫu · thay bằng liên kết của bạn", "Example URL · replace with your link")}</dt><dd>{url}</dd></div>
        <div><dt>{t("Rộng (Width)", "Width")}</dt><dd>1920 px</dd></div><div><dt>{t("Cao (Height)", "Height")}</dt><dd>1080 px</dd></div></dl>
      <p>{copy.steps[3]}</p>
    </div>
  </section>;
}

export default function LandingPage({ suffix, children }) {
  const [game, setGame] = useState("gi");
  const register = "/register" + suffix;
  const login = "/login" + suffix;
  const faq = [
    [t("Thắng và thua 50/50 là gì?", "What is a 50/50 win or loss?"), t("Khi lượt quay có cơ hội 50/50, nhận nhân vật giới hạn trên banner là thắng, nhận nhân vật thường là thua. Nếu muốn đo đúng 50/50, hãy bỏ qua lượt bảo đảm.", "On a 50/50, getting the featured character is a win. Getting a standard character is a loss. Exclude guaranteed pulls to track only 50/50 results.")],
    ...copy.answers,
    [t("Vì sao overlay có chữ tiếng Anh và chữ ký?", "What do the labels and signature mean?"), t("WIN là số lần thắng, LOSS là số lần thua, RATE là tỷ lệ thắng. Các mẫu OBS dùng nhãn tiếng Anh ngắn để tiết kiệm chỗ. Entering5824 là chữ ký cố định của tác giả.", "WIN and LOSS count results. RATE is the percentage of wins. The overlays use short English labels to save space. Entering5824 is the creator’s fixed signature.")],
  ];
  return <div className="cc-landing" lang={vi ? "vi" : "en"}>
    <header><div>
      <a className="landing-brand" href={"/" + suffix}><Sparkles/>Character Counter</a>
      <nav><a href="#features">{features}</a><a href="#how-it-works">{guide}</a><a href={"/showcase"+suffix}>{copy.pages["/showcase"][0]}</a></nav>
      <LanguageSwitch/><a className="landing-login" href={login}>{copy.login}</a><a className="landing-primary" href={register}>{copy.start}</a>
    </div></header>
    <main>
      <section className="landing-hero" id="preview">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span/>{t("Bộ đếm gacha miễn phí · Overlay OBS", "Free gacha counter · OBS overlay")}</div>
          <h1>{t("Ghi mỗi lần quay.", "Record every pull.")}<br/><span>{t("Biết rõ tỷ lệ thắng.", "Know your win rate.")}</span></h1>
          <p>{t("Tự ghi kết quả 50/50, xem tỷ lệ thắng và đưa bộ đếm lên livestream bằng OBS. Nhận nhân vật giới hạn là thắng, lệch sang nhân vật thường là thua.", "Log your 50/50 results, track your win rate and share it live on OBS. The featured character counts as a win and a standard character as a loss.")}</p>
          <div className="landing-actions"><a className="landing-primary" href={register}>{copy.start}<ArrowRight size={17}/></a><a href="#how-it-works">{t("Xem cách dùng","See how it works")}<ChevronDown size={16}/></a></div>
          <fieldset className="landing-game-list"><legend>{t("Chọn game để đổi mẫu OBS", "Choose a game to preview")}</legend>
            {GAME_IDS.map(id => <button type="button" key={id} aria-pressed={game === id} onClick={() => setGame(id)}>{game === id && <Check size={15}/>}{GAMES[id].label}</button>)}
          </fieldset>
        </div>
        <div id="demo"><Preview key={game} game={game}/></div>
      </section>
      <Features/>
      <Setup game={game}/>
      <section className="landing-section">
        <Heading label={t("Mẫu overlay OBS","OBS overlay gallery")}>{t("Xem trước theo trò chơi","Preview each game")}</Heading>
        <div className="landing-reel">{GAME_IDS.map(id => <a key={id} href="#demo" onClick={() => setGame(id)}>
          <DemoOverlay bundled game={id} win={12} lose={4} paused/>
          <strong>{GAMES[id].label}</strong><span>{t("Xem lớn và thử","Enlarge and try")} <ArrowRight size={15}/></span>
        </a>)}</div>
      </section>
      <section className="landing-section landing-faq">
        <h2>{copy.faq}</h2>
        {faq.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown size={18}/></summary><p>{answer}</p></details>)}
      </section>
      <section className="landing-closing"><h2>{t("Lưu kết quả 50/50 miễn phí", "Save your 50/50 results for free")}</h2>
        <div className="landing-actions"><a className="landing-primary" href={register}>{copy.start}<ArrowRight size={17}/></a><a href={login}>{copy.login}</a></div>
      </section>
      <footer>{children}<a href={"mailto:"+contact}>{t("Liên hệ và báo lỗi", "Contact and bug reports")} · {contact}</a>
        <p>© {new Date().getFullYear()} Entering5824 · {t("Dự án độc lập, không liên kết với HoYoverse hoặc Kuro Games.", "Independent project, unaffiliated with HoYoverse or Kuro Games.")}</p>
      </footer>
    </main>
  </div>;
}
