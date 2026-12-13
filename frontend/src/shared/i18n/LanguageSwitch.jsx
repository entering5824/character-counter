import { Globe2 } from "lucide-react";
import { language, switchLanguage } from "./language.js";
import "./language.css";

export default function LanguageSwitch({ disabled = false }) {
  const isEnglish = language === "en";
  const label = isEnglish ? "Chuyển sang tiếng Việt" : "Switch to English";
  return (
    <button type="button" className="cc-language-switch" onClick={switchLanguage}
      disabled={disabled} lang={isEnglish ? "vi" : "en"} title={label} aria-label={label}>
      <Globe2 size={15} aria-hidden="true" />
      {isEnglish ? "VI" : "EN"}
    </button>
  );
}
