import ProjectLinks from "../public/ProjectLinks.jsx";
import { translate } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { register } from "@/shared/api/authApi.js";
import Card from "@/shared/components/Card.jsx";
import { Button, Input, PasswordInput } from "@/shared/components/UiPrimitives.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { getGameAccentStyle } from "@/shared/lib/games/ui.js";

const turnstileWindow = /** @type {Window & { turnstile?: any }} */ (window);

export default function RegisterPage() {
  const { isAuthenticated } = useAuth();
  const { gameId } = useGame();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const widget = useRef(null);
  const container = useRef(null);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!siteKey || !container.current) return;
    let cancelled = false;
    const render = () => {
      if (!cancelled && container.current && turnstileWindow.turnstile && widget.current === null) widget.current = turnstileWindow.turnstile.render(container.current, { sitekey: siteKey, action: "register", callback: setToken, "expired-callback": () => setToken(""), "error-callback": () => setToken("") });
    };
    let script = /** @type {HTMLScriptElement | null} */ (document.querySelector('script[data-turnstile]'));
    if (!script) { script = document.createElement("script"); script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; script.async = true; script.dataset.turnstile = "true"; document.head.appendChild(script); }
    script.addEventListener("load", render);
    render();
    return () => { cancelled = true; script.removeEventListener("load", render); if (widget.current !== null && turnstileWindow.turnstile) turnstileWindow.turnstile.remove(widget.current); widget.current = null; };
  }, [siteKey]);

  if (isAuthenticated) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    const name = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,80}$/.test(name)) return setError(translate("Tên đăng nhập gồm 3–80 ký tự: chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang."));
    if (password.length < 8 || password.length > 500) return setError(translate("Mật khẩu phải có từ 8 đến 500 ký tự."));
    if (password !== confirmation) return setError(translate("Mật khẩu xác nhận không khớp."));
    if (!token) return setError(translate("Vui lòng hoàn tất xác minh bảo mật."));
    setError("");
    setLoading(true);
    try {
      await register({ username: name, password, turnstileToken: token });
      navigate(`/login?created=1&username=${encodeURIComponent(name)}`, { replace: true });
    } catch (failure) {
      setToken("");
      if (widget.current !== null && turnstileWindow.turnstile) turnstileWindow.turnstile.reset(widget.current);
      setError(failure.status === 409 ? translate("Tên đăng nhập đã được sử dụng hoặc không khả dụng.") : failure.status === 429 ? translate("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.") : translate("Không thể tạo tài khoản. Vui lòng thử lại."));
    } finally { setLoading(false); }
  }

  return <div className="cc-auth-shell app-canvas min-h-screen px-6 py-8 text-white max-sm:px-4" style={getGameAccentStyle(gameId)}>
    <div className="cc-auth-layout"><Card className="cc-auth-card cc-auth-card--form w-full max-w-[470px] p-8">
      <form className="cc-auth-form" onSubmit={submit} aria-busy={loading} noValidate>
        <div className="cc-auth-form-header"><div><LanguageSwitch /><span className="cc-auth-brand">CHARACTER COUNTER</span><h1>{translate("Đăng ký")}</h1><p>{translate("Tạo tài khoản để bắt đầu quản lý bộ đếm.")}</p></div></div>
        <div className="cc-auth-field-stack">
          <Input id="register-username" label={translate("Tên đăng nhập")} value={username} onChange={(event) => setUsername(event.target.value)} placeholder={translate("Tên đăng nhập")} required hideRequiredIndicator autoComplete="username" />
          <PasswordInput id="register-password" label={translate("Mật khẩu")} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={translate("Ít nhất 8 ký tự")} required hideRequiredIndicator autoComplete="new-password" visible={visible} onToggleVisibility={() => setVisible((value) => !value)} />
          <PasswordInput id="register-confirmation" label={translate("Xác nhận mật khẩu")} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder={translate("Nhập lại mật khẩu")} required hideRequiredIndicator autoComplete="new-password" visible={visible} onToggleVisibility={() => setVisible((value) => !value)} />
        </div>
        <div ref={container} />
        {!siteKey ? <div className="cc-auth-alert" role="alert">{translate("Đăng ký tạm thời không khả dụng.")}</div> : null}
        {error ? <div className="cc-auth-alert" role="alert">{error}</div> : null}
        <Button type="submit" label={loading ? translate("Đang tạo tài khoản...") : translate("Tạo tài khoản")} variant="primary" size="lg" isDisabled={loading} isLoading={loading} width="100%" />
        <div className="cc-auth-switch">{translate("Đã có tài khoản?")} <Link className="cc-auth-link font-semibold underline" to="/login">{translate("Đăng nhập")}</Link></div>
      </form>
          <div className="mt-4"><ProjectLinks/></div>
    </Card></div>
  </div>;
}
