import ProjectLinks from "../public/ProjectLinks.jsx";
import { translate } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./AuthProvider.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { getGameAccentStyle } from "@/shared/lib/games/ui.js";
import Card from "@/shared/components/Card.jsx";
import { Button, Input, PasswordInput } from "@/shared/components/UiPrimitives.jsx";
import Dialog from "@/shared/components/Dialog.jsx";

const LOGIN_ERROR_ID = "login-error-message";

export default function LoginScreen() {
  const { login, isAuthenticated } = useAuth();
  const { gameId } = useGame();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState(() => searchParams.get("username") || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const closeRef = useRef(null);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const clearError = () => {
    if (error) setError("");
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const normalizedUsername = username.trim();

    if (!normalizedUsername || !password) {
      const message = !normalizedUsername ? translate("Vui lòng nhập tên đăng nhập.") : translate("Vui lòng nhập mật khẩu.");
      setError(message);
      return;
    }

    setError("");
    setLoading(true);
    try {
      await login(normalizedUsername, password);
      const next = location.state?.from?.pathname || "/";
      navigate(next, { replace: true });
    } catch {
      const message = translate("Sai tài khoản hoặc mật khẩu.");
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cc-auth-shell app-canvas min-h-screen px-6 py-8 text-white max-sm:px-4" style={getGameAccentStyle(gameId)}>
      <div className="cc-auth-layout">

        <Card className="cc-auth-card cc-auth-card--form w-full max-w-[470px] p-8">
          <form className="cc-auth-form" onSubmit={onSubmit} aria-busy={loading} noValidate>
            <div className="cc-auth-form-header">
              <div>
                <LanguageSwitch /><span className="cc-auth-brand">CHARACTER COUNTER</span>
                <h1>{translate("Đăng nhập")}</h1>
                <p>{translate("Không gian quản lý dành cho streamer.")}</p>
              </div>
            </div>

            <div className="cc-auth-field-stack">
              {searchParams.get("created") === "1" ? <div className="cc-auth-alert" role="status">{translate("Tạo tài khoản thành công. Hãy đăng nhập để tiếp tục.")}</div> : null}
              <Input id="login-username" label={translate("Tên đăng nhập")} value={username} onChange={(event) => { setUsername(event.target.value); clearError(); }} placeholder={translate("Nhập tên đăng nhập")} hideRequiredIndicator required autoComplete="username" />
              <PasswordInput id="login-password" label={translate("Mật khẩu")} value={password} onChange={(event) => { setPassword(event.target.value); clearError(); }} placeholder={translate("Nhập mật khẩu")} hideRequiredIndicator required autoComplete="current-password" visible={showPassword} onToggleVisibility={() => setShowPassword((value) => !value)} />
            </div>

            {error ? <div id={LOGIN_ERROR_ID} className="cc-auth-alert" role="alert">{error}</div> : null}

            <Button
              type="submit"
              label={loading ? translate("Đang đăng nhập...") : translate("Đăng nhập")}
              variant="primary"
              size="lg"
              isDisabled={loading}
              isLoading={loading}
              width="100%"
            />

            <button type="button" className="cc-auth-link text-left text-sm font-semibold underline" onClick={() => setForgotOpen(true)}>{translate("Quên mật khẩu?")}</button>

            <div className="cc-auth-switch">{translate("Chưa có tài khoản?")} <Link className="cc-auth-link font-semibold underline" to="/register">{translate("Đăng ký")}</Link></div>
          </form>
          <div className="mt-4"><ProjectLinks/></div>
        </Card>
      </div>
      <Dialog open={forgotOpen} onClose={() => setForgotOpen(false)} title={translate("Quên mật khẩu?")} description={translate("Liên hệ quản trị viên để xác minh và hỗ trợ đặt lại mật khẩu.")} initialFocusRef={closeRef} panelClassName="w-full max-w-md rounded-2xl border border-slate-700/70 bg-[var(--cc-bg-elevated)] p-6 shadow-[var(--cc-shadow-lg)]">
        <div className="mt-4 space-y-1 text-sm text-white"><p>Discord: <strong>hxr_entering</strong></p><p>YouTube: <strong>gi-entering</strong></p></div>
        <div className="mt-5 flex justify-end"><button ref={closeRef} type="button" className="cc-setting-action" onClick={() => setForgotOpen(false)}>{translate("Đã hiểu")}</button></div>
      </Dialog>
    </div>
  );
}
