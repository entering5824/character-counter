import { publicCopy } from "../../../../shared/publicPages.js";
import PasswordForm from "../auth/PasswordForm.jsx";
import { useState } from "react";
import { ArrowLeft, Download, Trash2, Mail } from "lucide-react";
import { useAuth } from "@/features/auth/authContext.js";
import { apiRequest } from "../../shared/api/client.js";
import { forgetUser } from "../../shared/api/authStorage.js";
import { language, translate as t } from "../../shared/i18n/language.js";
import { contact, policies } from "../../shared/i18n/resources/policies.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import ProjectLinks from "./ProjectLinks.jsx";


function clearLocalAccount(user) {
  const owners = [user.id, user.username, user.username.toLowerCase()].filter(Boolean).map(encodeURIComponent);
  const prefixes = owners.flatMap(owner => ["cc:preferences:", "cc:counter-mutations:", "cc:scores:v2:", "cc:reset:cc:scores:v2:"].map(prefix => prefix + owner + ":"));
  for (const key of Object.keys(localStorage)) {
    if (prefixes.some(prefix => key.startsWith(prefix)) || key === "obs-onboarding:v2-single-pool:" + user.username) localStorage.removeItem(key);
  }
  forgetUser(user.token);
}

function AccountTools({ user }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);
  async function download() {
    setBusy(true);
    setMessage("");
    try {
      const data = await apiRequest("/api/account/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.download = "character-counter.json";
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setMessage(t("Tải xuống thành công."));
    } catch { setMessage(t("Vui lòng thử lại sau.")); }
    finally { setBusy(false); }
  }
  async function remove(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      await apiRequest("/api/account", { method: "DELETE", body: JSON.stringify({
        username: user.username, password: form.get("password"), confirm: form.get("confirm"),
      }) });
      try { clearLocalAccount(user); } finally { window.location.replace("/login"); }
    } catch (error) {
      setMessage(error.status === 403 ? t("Sai mật khẩu.") : error.message === "last administrator"
        ? t("Cần chuyển quyền quản trị trước khi xóa.") : t("Vui lòng thử lại sau."));
      setBusy(false);
    }
  }
  return <>
    <section><h2>{t("Mật khẩu và khôi phục")}</h2><PasswordForm user={user}/></section>
    <section><h2>{t("Dữ liệu cá nhân")}</h2><p>{t("Hồ sơ, điểm và lịch sử lượt quay.")}</p>
      <button className="project-action" type="button" onClick={download} disabled={busy}><Download size={16}/>{t("Tải dữ liệu JSON")}</button>
    </section>
    <section><h2>{t("Xóa tài khoản")}</h2><p>{t("Xóa điểm và lịch sử của bạn trên tất cả game.")}</p>
      {!confirming ? <button type="button" className="project-action danger" disabled={busy} onClick={() => { setConfirming(true); setMessage(""); }}>
        <Trash2 size={16}/>{t("Xóa tài khoản")}</button> :
        <form aria-label={t("Xóa tài khoản")} onSubmit={remove}>
          <label>{t("Mật khẩu")}<input name="password" type="password" maxLength={500} required autoComplete="current-password"/></label>
          <label>{t("Nhập {} để xác nhận.", "DELETE")}<input name="confirm" required pattern="DELETE" autoComplete="off"/></label>
          <label><input type="checkbox" required/> {t("Tôi hiểu thao tác này không thể hoàn tác.")}</label>
          <div><button type="button" className="project-action" disabled={busy} onClick={() => { setConfirming(false); setMessage(""); }}>{t("Hủy")}</button>
          <button className="project-action danger" disabled={busy} type="submit">{t("Xóa vĩnh viễn")}</button></div>
        </form>}
    </section>
    <p role="status">{busy ? t("Đang xử lý…") : message}</p>
  </>;
}

export default function ProjectPage({ page }) {
  const { user } = useAuth();
  const lang = language === "vi" ? "vi" : "en";
  const info = publicCopy(lang).pages["/" + page];
  return <main className="project-page app-canvas">
    <div className="project-wrap">
      <header><a href={language === "vi" ? "/" : "/?lang=" + language}><ArrowLeft size={16}/> Character Counter</a><LanguageSwitch/></header>
      <article>
        <small>{page === "account" ? user.username : "20.12.2026 · Entering5824"}</small>
        <h1 lang={info ? lang : language}>{info ? info[0] : t("Tài khoản")}</h1>
        {info && <p lang={lang}>{info[1]}</p>}
        {page === "account" ? <AccountTools user={user}/> :
          <div lang={lang}>{policies[lang][page].map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>)}
            <a className="project-mail" href={"mailto:" + contact + "?subject=" + encodeURIComponent("Character Counter / " + page)}><Mail size={17}/>{contact}</a>
          </div>}
      </article>
      <ProjectLinks/>
    </div>
  </main>;
}
