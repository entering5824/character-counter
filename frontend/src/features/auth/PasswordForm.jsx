import { useState } from "react";
import { apiRequest } from "../../shared/api/client.js";
import { forgetUser } from "../../shared/api/authStorage.js";
import { translate as t } from "../../shared/i18n/language.js";

export default function PasswordForm({ user = null, initialName = "" }) {
  const [generate, setGenerate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");
  const recovering = !user;
  const action = recovering ? "recover" : generate ? "code" : "change";
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const entered = String(fields.get("password"));
    const password = recovering ? entered.trim() : entered;
    const newPassword = fields.get("newPassword");
    if (!generate && newPassword !== fields.get("confirm")) return setMessage(t("Mật khẩu nhập lại không khớp."));
    if (!generate && newPassword === password) return setMessage(t("Hãy chọn mật khẩu mới khác thông tin vừa nhập."));
    setBusy(true);
    setMessage("");
    try {
      const result = await apiRequest("/api/auth/password/" + action, {
        method: "POST", anonymous: recovering,
        headers: user ? { Authorization: "Bearer " + user.token } : {},
        body: JSON.stringify({ username: fields.get("username"), password, newPassword }),
      });
      form.reset();
      if (generate) return setCode(result.code);
      if (user) forgetUser(user.token);
      window.alert(t("Đã đổi mật khẩu. Hãy đăng nhập lại và tạo mã khôi phục mới."));
      window.location.replace("/login");
    } catch (error) {
      setMessage(error.status === 429 || error.payload?.code === "TURNSTILE_REQUIRED" ? t("Quá nhiều lần thử. Hãy thử lại sau 15 phút.") :
        error.status === 403 ? t(recovering ? "Tên đăng nhập hoặc mã khôi phục không đúng." : "Mật khẩu hiện tại không đúng.") :
        t("Không thể hoàn tất. Vui lòng thử lại sau."));
    } finally { setBusy(false); }
  }
  if (code) return <div role="status">
    <p>{t("Lưu mã này ở nơi an toàn. Mã chỉ hiển thị một lần và thay thế mã cũ.")}</p>
    <code className="block break-all select-all py-3">{code}</code>
    <button className="project-action" onClick={() => setCode("")}>{t("Đã lưu mã")}</button>
  </div>;
  const input = "block w-full rounded-lg border border-slate-600 bg-transparent p-2";
  return <>
    {!recovering && <p>{t("Tạo mã dùng một lần để đặt lại mật khẩu nếu bạn quên. Đổi mật khẩu sẽ hủy mã cũ và đăng xuất mọi thiết bị.")}</p>}
    <form key={action} onSubmit={submit} className="my-3 grid gap-3">
      {recovering && <label>{t("Tên đăng nhập")}<input className={input} required name="username" defaultValue={initialName} maxLength={80} autoComplete="username"/></label>}
      <label>{t(recovering ? "Mã khôi phục" : "Mật khẩu hiện tại")}<input className={input} required type="password" name="password" maxLength={500} autoComplete={recovering ? "one-time-code" : "current-password"}/></label>
      {!generate && <>
        <label>{t("Mật khẩu mới (ít nhất 8 ký tự)")}<input className={input} required type="password" name="newPassword" minLength={8} maxLength={500} autoComplete="new-password"/></label>
        <label>{t("Nhập lại mật khẩu mới")}<input className={input} required type="password" name="confirm" maxLength={500} autoComplete="new-password"/></label>
      </>}
      {message && <p role="alert">{message}</p>}
      <button type="submit" disabled={busy} className={recovering ? "cc-setting-action" : "project-action"}>{t(busy ? "Đang xử lý…" : generate ? "Tạo mã mới" : recovering ? "Đặt lại mật khẩu" : "Đổi mật khẩu")}</button>
      {!recovering && <button disabled={busy} type="button" className="underline" onClick={() => { setGenerate(!generate); setMessage(""); }}>{t(generate ? "Quay lại đổi mật khẩu" : "Tạo mã khôi phục")}</button>}
    </form>
  </>;
}
