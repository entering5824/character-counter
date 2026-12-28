import { registrationClosed } from "../../shared/api/authApi.js";
import PasswordForm from "./PasswordForm.jsx";
import VerificationNotice from "./VerificationNotice.jsx";
import { useTurnstile } from "../../shared/useTurnstile.js";
import AuthStage from "./AuthStage.jsx";
import { translate } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth/authContext.js";
import { Input, PasswordInput } from "@/shared/components/UiPrimitives.jsx";
import Dialog from "@/shared/components/Dialog.jsx";

const LOGIN_ERROR_ID = "login-error-message";

export default function LoginScreen() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState(() => typeof location.state?.registeredName === "string" ? location.state.registeredName : "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [challenged, setChallenged] = useState(false);
  const { token, container, siteKey, reset, failed, retry } = useTurnstile("login", challenged, setError);
  const [remember, setRemember] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const checkCapsLock = event => setCapsLock(event.getModifierState("CapsLock"));
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const closeRef = useRef(null);

  const [success, setSuccess] = useState(false);
  const next = location.state?.from?.pathname || "/";
  const welcome = !!username.trim() && location.state?.registeredName === username.trim();
  useEffect(() => {
    if (!success) return;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480;
    const timer = setTimeout(() => navigate(next, { replace: true, state: welcome ? { welcome: true } : null }), delay);
    return () => clearTimeout(timer);
  }, [success, navigate, next, welcome]);

  if (isAuthenticated && !loading) return <Navigate to="/" replace />;

  const clearError = () => {
    if (error) setError(null);
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (loading || (challenged && !token)) return;
    const normalizedUsername = username.trim();

    if (!normalizedUsername || !password) {
      const message = !normalizedUsername ? translate("Vui lòng nhập tên đăng nhập.") : translate("Vui lòng nhập mật khẩu.");
      setError({ field: !normalizedUsername ? "username" : "password", message });
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await login(normalizedUsername, password, remember, token || undefined);
      setSuccess(true);
    } catch (failure) {
      if (challenged) reset();
      if (failure.payload?.code === "TURNSTILE_REQUIRED") setChallenged(true);
      const message = failure.payload?.code === "TURNSTILE_REQUIRED" ? translate("Vui lòng hoàn tất xác minh bảo mật.")
        : failure.status === 401 ? translate("Sai tài khoản hoặc mật khẩu.")
        : failure.status === 429 ? translate("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.")
        : translate("Không thể đăng nhập. Vui lòng thử lại.");
      setError({ field: failure.status === 401 ? "password" : "form", message });
      setLoading(false);
    }
  };

  return (
    <>
      <AuthStage>
          <form className="cc-auth-form" onSubmit={onSubmit} aria-busy={loading} noValidate>
            <div className="cc-auth-form-header">
              <div>
                <LanguageSwitch /><span className="cc-auth-brand">CHARACTER COUNTER</span>
                <h1>{translate("Đăng nhập")}</h1>
                <p>{translate("Ghi kết quả gacha và hiển thị trực tiếp trên OBS.")}</p>
              </div>
            </div>

            <div className="cc-auth-field-stack">
              {searchParams.get("created") === "1" ? <div className="cc-auth-alert" role="status">{translate("Tạo tài khoản thành công. Hãy đăng nhập để tiếp tục.")}</div> : null}
              <Input id="login-username" name="username" readOnly={loading} error={error?.field === "username" ? error.message : undefined} label={translate("Tên đăng nhập")} value={username} onChange={(event) => { setUsername(event.target.value); clearError(); }} placeholder={translate("Nhập tên đăng nhập")} hideRequiredIndicator required autoComplete="username" />
              <PasswordInput id="login-password" name="password" readOnly={loading}
                onKeyDown={checkCapsLock} onKeyUp={checkCapsLock} onBlur={() => setCapsLock(false)}
                aria-invalid={error?.field === "password"}
                aria-describedby={[error?.field === "password" && LOGIN_ERROR_ID, capsLock && "login-caps"].filter(Boolean).join(" ") || undefined}
                label={translate("Mật khẩu")} value={password} onChange={(event) => { setPassword(event.target.value); clearError(); }} placeholder={translate("Nhập mật khẩu")} hideRequiredIndicator required autoComplete="current-password" visible={showPassword} onToggleVisibility={() => setShowPassword((value) => !value)} />
              {challenged && <div ref={container} />}
              {challenged && (failed || !siteKey) && <VerificationNotice retry={siteKey ? retry : undefined} />}
              {error && error.field !== "username" && !(challenged && (failed || !siteKey)) && <div id={LOGIN_ERROR_ID} role="alert">{error.message}</div>}
              {capsLock && <div id="login-caps" role="status">{translate("Caps Lock đang bật.")}</div>}
              <label className="cc-login-remember">
                <input id="login-remember" type="checkbox" checked={remember} disabled={loading} onChange={event => setRemember(event.target.checked)} />
                {translate("Ghi nhớ đăng nhập")}
              </label>
            </div>

            <button type="submit" className="cc-summon" disabled={loading || (challenged && !token)}
              data-success={success} aria-live="polite" aria-busy={loading && !success}>
              {success ? translate("Đăng nhập thành công") : loading ? translate("Đang đăng nhập...") : translate("Đăng nhập")}
            </button>

            <button type="button" className="cc-auth-link text-left text-sm font-semibold underline" onClick={() => setForgotOpen(true)}>{translate("Quên mật khẩu?")}</button>

            {!registrationClosed() && <div className="cc-auth-switch">{translate("Chưa có tài khoản?")} <Link className="cc-auth-link font-semibold underline" to="/register">{translate("Tạo tài khoản")}</Link></div>}
          </form>
      </AuthStage>
      <Dialog open={forgotOpen} onClose={() => setForgotOpen(false)} title={translate("Quên mật khẩu?")} description={translate("Nhập mã dùng một lần đã lưu từ trang Tài khoản.")} initialFocusRef={closeRef} panelClassName="w-full max-w-md rounded-2xl border border-slate-700/70 bg-[var(--cc-bg-elevated)] p-6 shadow-[var(--cc-shadow-lg)]">
        {forgotOpen && <PasswordForm initialName={username}/> }
        <p>{translate("Chưa có mã? Liên hệ quản trị viên để xác minh tài khoản.")}</p>
        <div className="mt-4 space-y-1 text-sm text-white"><p>Discord: <strong>hxr_entering</strong></p><p>YouTube: <strong>gi-entering</strong></p></div>
        <div className="mt-5 flex justify-end"><button ref={closeRef} type="button" className="cc-setting-action" onClick={() => setForgotOpen(false)}>{translate("Đã hiểu")}</button></div>
      </Dialog>
    </>
  );
}
