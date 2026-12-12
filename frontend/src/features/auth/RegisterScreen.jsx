import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { register } from "@/shared/api/authApi.js";
import Card from "@/shared/components/Card.jsx";
import { Button, Input, PasswordInput } from "@/shared/components/UiPrimitives.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import { getGameAccentStyle } from "@/shared/lib/games/ui.js";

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

  if (isAuthenticated) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    const name = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,80}$/.test(name)) return setError("Tên đăng nhập gồm 3–80 ký tự: chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.");
    if (password.length < 8 || password.length > 500) return setError("Mật khẩu phải có từ 8 đến 500 ký tự.");
    if (password !== confirmation) return setError("Mật khẩu xác nhận không khớp.");
    setError("");
    setLoading(true);
    try {
      await register({ username: name, password });
      navigate(`/login?created=1&username=${encodeURIComponent(name)}`, { replace: true });
    } catch (failure) {
      setError(failure.status === 409 ? "Tên đăng nhập đã được sử dụng hoặc không khả dụng." : failure.status === 429 ? "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." : "Không thể tạo tài khoản. Vui lòng thử lại.");
    } finally { setLoading(false); }
  }

  return <div className="cc-auth-shell app-canvas min-h-screen px-6 py-8 text-white max-sm:px-4" style={getGameAccentStyle(gameId)}>
    <div className="cc-auth-layout"><Card className="cc-auth-card cc-auth-card--form w-full max-w-[470px] p-8">
      <form className="cc-auth-form" onSubmit={submit} aria-busy={loading} noValidate>
        <div className="cc-auth-form-header"><div><span className="cc-auth-brand">CHARACTER COUNTER</span><h1>Đăng ký</h1><p>Tạo tài khoản để bắt đầu quản lý bộ đếm.</p></div></div>
        <div className="cc-auth-field-stack">
          <Input id="register-username" label="Tên đăng nhập" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Tên đăng nhập" required hideRequiredIndicator autoComplete="username" />
          <PasswordInput id="register-password" label="Mật khẩu" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ít nhất 8 ký tự" required hideRequiredIndicator autoComplete="new-password" visible={visible} onToggleVisibility={() => setVisible((value) => !value)} />
          <PasswordInput id="register-confirmation" label="Xác nhận mật khẩu" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Nhập lại mật khẩu" required hideRequiredIndicator autoComplete="new-password" visible={visible} onToggleVisibility={() => setVisible((value) => !value)} />
        </div>
        {error ? <div className="cc-auth-alert" role="alert">{error}</div> : null}
        <Button type="submit" label={loading ? "Đang tạo tài khoản..." : "Tạo tài khoản"} variant="primary" size="lg" isDisabled={loading} isLoading={loading} width="100%" />
        <div className="cc-auth-switch">Đã có tài khoản? <Link className="cc-auth-link font-semibold underline" to="/login">Đăng nhập</Link></div>
      </form>
    </Card></div>
  </div>;
}
