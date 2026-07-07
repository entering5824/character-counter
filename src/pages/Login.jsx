import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/useAuth.js";
import { useGame } from "../lib/gameContext.jsx";
import { getGameAccentStyle } from "../lib/gameUi.js";

const LOGIN_ERROR_ID = "login-error-message";

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { gameId } = useGame();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  if (isAuthenticated) return <Navigate to="/" replace />;

  const clearError = () => {
    if (error) setError("");
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const normalizedUsername = username.trim();

    if (!normalizedUsername || !password) {
      const message = !normalizedUsername ? "Vui lòng nhập tên đăng nhập." : "Vui lòng nhập mật khẩu.";
      setError(message);
      toast({ body: message, type: "error", uniqueID: "auth-status" });
      return;
    }

    setError("");
    setLoading(true);
    try {
      await login(normalizedUsername, password);
      toast({ body: "Đăng nhập thành công.", uniqueID: "auth-status" });
      const next = location.state?.from?.pathname || "/";
      navigate(next, { replace: true });
    } catch {
      const message = "Sai tài khoản hoặc mật khẩu.";
      setError(message);
      toast({ body: message, type: "error", uniqueID: "auth-status" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cc-auth-shell app-canvas min-h-screen px-6 py-8 text-white max-sm:px-4" style={getGameAccentStyle(gameId)}>
      <div className="cc-auth-layout">

        <Card padding={8} width="100%" maxWidth={470} className="cc-auth-card cc-auth-card--form rounded-[30px]">
          <form className="cc-auth-form" onSubmit={onSubmit} aria-busy={loading} noValidate>
            <div className="cc-auth-form-header">
              <div>
                <h2>Đăng nhập</h2>
              </div>
            </div>

            <div className="cc-auth-field-stack">
              <TextInput
                id="login-username"
                label="Tên đăng nhập"
                value={username}
                onChange={(value) => { setUsername(value); clearError(); }}
                placeholder="Nhập tên đăng nhập"
                isRequired
                autoComplete="username"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? LOGIN_ERROR_ID : undefined}
                width="100%"
                size="lg"
                status={error ? { type: "error" } : undefined}
              />
              <TextInput
                id="login-password"
                type="password"
                label="Mật khẩu"
                value={password}
                onChange={(value) => { setPassword(value); clearError(); }}
                placeholder="Nhập mật khẩu"
                isRequired
                autoComplete="current-password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? LOGIN_ERROR_ID : undefined}
                width="100%"
                size="lg"
                status={error ? { type: "error", message: error } : undefined}
              />
            </div>

            {error ? <div id={LOGIN_ERROR_ID} className="cc-auth-alert" role="alert">{error}</div> : null}

            <Button
              type="submit"
              label={loading ? "Đang đăng nhập..." : "Đăng nhập"}
              variant="primary"
              size="lg"
              isDisabled={loading}
              isLoading={loading}
              width="100%"
            />

            <div className="cc-auth-switch">
              Chưa có tài khoản? <Link to="/register" className="cc-auth-link font-semibold underline">Đăng ký streamer</Link>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
