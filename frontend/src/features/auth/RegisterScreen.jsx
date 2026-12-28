import AuthStage from "./AuthStage.jsx";
import { translate } from "../../shared/i18n/language.js";
import LanguageSwitch from "../../shared/i18n/LanguageSwitch.jsx";
import VerificationNotice from "./VerificationNotice.jsx";
import { useTurnstile } from "../../shared/useTurnstile.js";
import { measureOnce } from "../../shared/lib/measurements.js";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/authContext.js";
import { register, registrationClosed } from "@/shared/api/authApi.js";
import { Button, Input, PasswordInput } from "@/shared/components/UiPrimitives.jsx";



export default function RegisterPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const closed = registrationClosed();
  useEffect(() => { if (!closed && !isAuthenticated) measureOnce("register_view"); }, [closed, isAuthenticated]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState({ password: false, confirmation: false });
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState({});
  const name = username.trim();
  const errors = {
    username: !/^[a-zA-Z0-9_.-]{3,80}$/.test(name) ? translate("Tên đăng nhập gồm 3–80 ký tự: chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.") : "",
    password: password.length < 8 || password.length > 500 ? translate("Mật khẩu phải có từ 8 đến 500 ký tự.") : "",
    confirmation: !confirmation || password !== confirmation ? translate("Mật khẩu xác nhận không khớp.") : "",
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  function field(key, value, update) {
    return {
      id: "register-" + key,
      value,
      readOnly: loading,
      error: submitted || touched[key] || value ? errors[key] : "",
      onBlur: () => setTouched(current => ({ ...current, [key]: true })),
      onChange: event => {
        update(event.target.value);
        setError("");
      },
    };
  }
  const { token, container, siteKey, reset, failed, retry } = useTurnstile("register", !closed, setError);
  if (isAuthenticated) return <Navigate to="/" replace />;

  if (closed) return <AuthStage>
    <section className="cc-auth-form">
      <div className="cc-auth-form-header"><div><LanguageSwitch/>
        <h1>{translate("Đăng ký tạm thời không khả dụng.")}</h1>
      </div></div>
      <Link className="cc-auth-link underline" to="/login">{translate("Đăng nhập")}</Link>
      <Link className="cc-auth-link underline" to="/">Character Counter</Link>
    </section>
  </AuthStage>;

  async function submit(event) {
    event.preventDefault();
    if (loading) return;
    setSubmitted(true);
    const first = Object.keys(errors).find(key => errors[key]);
    if (first) {
      event.currentTarget.elements.namedItem("register-" + first)?.focus();
      return;
    }
    if (!token) return setError(translate("Vui lòng hoàn tất xác minh bảo mật."));
    setError("");
    setLoading(true);
    try {
      await register({ username: name, password, turnstileToken: token });
      measureOnce("registered");
      navigate("/login?created=1", { replace: true, state: { registeredName: name } });
    } catch (failure) {
      reset();
      setError(failure.status === 409 ? translate("Tên đăng nhập đã được sử dụng hoặc không khả dụng.") : failure.status === 429 ? translate("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.") : translate("Không thể tạo tài khoản. Vui lòng thử lại."));
    } finally { setLoading(false); }
  }

  return <AuthStage>
      <form className="cc-auth-form" onSubmit={submit} aria-busy={loading} noValidate>
        <div className="cc-auth-form-header"><div><LanguageSwitch /><span className="cc-auth-brand">CHARACTER COUNTER</span><h1>{translate("Tạo tài khoản")}</h1><p>{translate("Tạo tài khoản để bắt đầu quản lý bộ đếm.")}</p></div></div>
        <div className="cc-auth-field-stack">
          <Input {...field("username", username, setUsername)} aria-describedby="username-help" label={translate("Tên đăng nhập")} placeholder={translate("Tên đăng nhập")} required hideRequiredIndicator autoComplete="username" />
          <p id="username-help" className="text-xs leading-relaxed">{translate("Hãy dùng biệt danh. Tên đăng nhập xuất hiện trên hồ sơ công khai và trong liên kết OBS.")}</p>
          <PasswordInput {...field("password", password, setPassword)} label={translate("Mật khẩu")} placeholder={translate("Ít nhất 8 ký tự")} required hideRequiredIndicator autoComplete="new-password" visible={visible.password} onToggleVisibility={() => setVisible(v => ({ ...v, password: !v.password }))} />
          <PasswordInput {...field("confirmation", confirmation, setConfirmation)} label={translate("Xác nhận mật khẩu")} placeholder={translate("Nhập lại mật khẩu")} required hideRequiredIndicator autoComplete="new-password" visible={visible.confirmation} onToggleVisibility={() => setVisible(v => ({ ...v, confirmation: !v.confirmation }))} />
        </div>
        <div ref={container} />
        {failed && <VerificationNotice retry={retry} />}
        {!siteKey ? <div className="cc-auth-alert" role="alert">{translate("Đăng ký tạm thời không khả dụng.")}</div> : null}
        {error ? <div className="cc-auth-alert" role="alert">{error}</div> : null}
        <Button type="submit" label={loading ? translate("Đang tạo tài khoản...") : translate("Tạo tài khoản")} variant="primary" size="lg" isDisabled={loading} isLoading={loading} width="100%" />
        <div className="cc-auth-switch">{translate("Đã có tài khoản?")} <Link className="cc-auth-link font-semibold underline" to="/login">{translate("Đăng nhập")}</Link></div>
      </form>
    </AuthStage>;
}
