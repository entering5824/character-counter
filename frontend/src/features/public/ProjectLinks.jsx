import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Copy, Check } from "lucide-react";
import { translate as t } from "../../shared/i18n/language.js";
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
  return <footer className="project-links">
    <nav>
      <Link to="/privacy">{t("Quyền riêng tư")}</Link>
      <Link to="/terms">{t("Điều khoản")}</Link>
      <Link to="/takedown">{t("Gỡ nội dung")}</Link>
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
