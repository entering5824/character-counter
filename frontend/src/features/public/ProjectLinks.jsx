import { useState } from "react";
import { Heart, Copy, Check } from "lucide-react";
import { language, translate as t } from "../../shared/i18n/language.js";
import "./project.css";

const number = "030421050897";
export default function ProjectLinks() {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setManual(false);
    } catch { setManual(true); }
  }
  const suffix = language === "vi" ? "" : "?lang=" + language;
  return <footer className="project-links">
    <nav>
      <a href={"/" + suffix}>Character Counter</a>
      <a href={"/showcase" + suffix}>Showcase</a>
      <a href={"/privacy" + suffix}>{t("Quyền riêng tư")}</a>
      <a href={"/terms" + suffix}>{t("Điều khoản")}</a>
      <a href={"/takedown" + suffix}>{t("Gỡ nội dung")}</a>
      <details onToggle={() => { setCopied(false); setManual(false); }}>
        <summary><Heart size={13}/>{t("Ủng hộ")}</summary>
        <div className="project-support">
          <p>{t("Ủng hộ chi phí máy chủ và MongoDB")}</p>
          <div><strong>MB Bank</strong><code>{number}</code>
            <button type="button" aria-label={copied ? t("Đã sao chép") : t("Sao chép")} onClick={copy}>
              {copied ? <Check size={16}/> : <Copy size={16}/>}
            </button>
          </div>
          {copied && <span role="status">{t("Đã sao chép")}</span>}
          {manual && <input aria-label="MB Bank" readOnly value={number} onFocus={e => e.target.select()}/>}
        </div>
      </details>
    </nav>
  </footer>;
}
