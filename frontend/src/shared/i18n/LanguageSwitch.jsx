import { Globe2 } from "lucide-react";
import { language, languages, switchLanguage } from "./language.js";
import "./language.css";

export default function LanguageSwitch({ disabled = false }) {
  return <label className="cc-language-switch" title={languages[language].name}>
    <Globe2 size={15} aria-hidden="true" />
    <span aria-hidden="true">{language.toUpperCase()} ▾</span>
    <select aria-label="Language" value={language} disabled={disabled} onChange={event => switchLanguage(event.target.value)}>
      {Object.entries(languages).map(([code, entry]) => <option key={code} value={code} lang={code}>{entry.name}</option>)}
    </select>
  </label>;
}
