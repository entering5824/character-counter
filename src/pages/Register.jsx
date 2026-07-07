import { useMemo, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/useAuth.js";
import { useGame } from "../lib/gameContext.jsx";
import { getGameAccentStyle } from "../lib/gameUi.js";

const EMPTY_ERRORS = Object.freeze({ username: "", password: "", streamerProof: "", form: "" });

function getRegisterError(error) {
  if (error?.status === 409) {
    return {
      ...EMPTY_ERRORS,
      username: "Tên đăng nhập đã tồn tại. Hãy chọn tên khác.",
    };
  }

  if (error?.status === 400) {
    const message = String(error?.payload?.error || error?.message || "").toLowerCase();
    if (message.includes("streamer proof")) {
      return {
        ...EMPTY_ERRORS,
        streamerProof: "Vui lòng nhập tên kênh hoặc bằng chứng bạn là streamer.",
      };
    }
    return {
      ...EMPTY_ERRORS,
      form: "Vui lòng kiểm tra lại tên đăng nhập, mật khẩu và bằng chứng streamer.",
    };
  }

  return {
    ...EMPTY_ERRORS,
    form: "Đăng ký thất bại. Vui lòng thử lại sau.",
  };
}

function getPasswordScore(password) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const { gameId } = useGame();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [streamerProof, setStreamerProof] = useState("");
  const [errors, setErrors] = useState(EMPTY_ERRORS);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const passwordScore = useMemo(() => getPasswordScore(password), [password]);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const setField = (field, setter) => (value) => {
    setter(value);
    setErrors((current) => ({ ...current, [field]: "", form: "" }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    const normalizedUsername = username.trim();
    const normalizedProof = streamerProof.trim();
    const nextErrors = { ...EMPTY_ERRORS };

    if (!normalizedUsername) nextErrors.username = "Vui lòng nhập tên đăng nhập.";
    if (!password.trim()) nextErrors.password = "Vui lòng nhập mật khẩu.";
    if (password.trim() && password.length < 6) nextErrors.password = "Mật khẩu nên có ít nhất 6 ký tự.";
    if (!normalizedProof) nextErrors.streamerProof = "Vui lòng nhập tên kênh hoặc bằng chứng bạn là streamer.";

    if (nextErrors.username || nextErrors.password || nextErrors.streamerProof) {
      setErrors(nextErrors);
      const message = nextErrors.streamerProof || nextErrors.username || nextErrors.password;
      toast({ body: message, type: "error", uniqueID: "register-status" });
      return;
    }

    setErrors(EMPTY_ERRORS);
    setLoading(true);
    try {
      await register(normalizedUsername, password, normalizedProof);
      toast({ body: "Đăng ký thành công. Bạn có thể đăng nhập.", uniqueID: "register-status" });
      navigate("/login", { replace: true });
    } catch (error) {
      const fieldErrors = getRegisterError(error);
      setErrors(fieldErrors);
      const message = fieldErrors.username || fieldErrors.streamerProof || fieldErrors.password || fieldErrors.form;
      toast({ body: message, type: "error", uniqueID: "register-status" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cc-auth-shell app-canvas min-h-screen px-6 py-8 text-white max-sm:px-4" style={getGameAccentStyle(gameId)}>
      <div className="cc-auth-layout cc-auth-layout--register">


        <Card padding={8} width="100%" maxWidth={500} className="cc-auth-card cc-auth-card--form rounded-[30px]">
          <form className="cc-auth-form" onSubmit={onSubmit} aria-busy={loading} noValidate>
            <div className="cc-auth-form-header">
              <span className="cc-pill w-fit">Đăng ký streamer</span>
              <div>
                <h2>Tạo tài khoản</h2>
              </div>
            </div>

            <div className="cc-auth-field-stack">
              <TextInput
                label="Tên đăng nhập"
                value={username}
                onChange={setField("username", setUsername)}
                placeholder="Ví dụ: entering"
                isRequired
                autoComplete="username"
                aria-invalid={Boolean(errors.username)}
                aria-describedby={errors.username ? "register-username-error" : undefined}
                width="100%"
                size="lg"
                status={errors.username ? { type: "error", message: errors.username } : undefined}
                id="register-username"
              />
              <TextInput
                type="password"
                label="Mật khẩu"
                value={password}
                onChange={setField("password", setPassword)}
                placeholder="Tối thiểu 6 ký tự"
                isRequired
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "register-password-error" : undefined}
                width="100%"
                size="lg"
                status={errors.password ? { type: "error", message: errors.password } : undefined}
                id="register-password"
              />
              <div className="cc-auth-password-meter" aria-hidden="true">
                {[0, 1, 2, 3].map((item) => <span key={item} className={item < passwordScore ? "is-active" : ""} />)}
              </div>
              <TextArea
                label="Bằng chứng streamer"
                value={streamerProof}
                onChange={setField("streamerProof", setStreamerProof)}
                placeholder="Tên kênh / link livestream / bằng chứng bạn là streamer"
                rows={4}
                isRequired
                aria-invalid={Boolean(errors.streamerProof)}
                aria-describedby={errors.streamerProof ? "register-proof-error" : undefined}
                width="100%"
                status={errors.streamerProof ? { type: "error", message: errors.streamerProof } : undefined}
                id="register-proof"
              />
            </div>

            {errors.username ? <span id="register-username-error" className="sr-only">{errors.username}</span> : null}
            {errors.password ? <span id="register-password-error" className="sr-only">{errors.password}</span> : null}
            {errors.streamerProof ? <span id="register-proof-error" className="sr-only">{errors.streamerProof}</span> : null}
            {errors.form ? <div className="cc-auth-alert" role="alert">{errors.form}</div> : null}

            <Button
              type="submit"
              label={loading ? "Đang đăng ký..." : "Tạo tài khoản"}
              variant="primary"
              size="lg"
              isDisabled={loading}
              isLoading={loading}
              width="100%"
            />

            <div className="cc-auth-switch">
              Đã có tài khoản? <Link to="/login" className="cc-auth-link font-semibold underline">Đăng nhập</Link>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
