import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/useAuth.js";

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      const next = location.state?.from?.pathname || "/";
      navigate(next, { replace: true });
    } catch {
      setError("Sai tai khoan hoac mat khau.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-[#0f0f10] px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 space-y-4">
        <h1 className="text-xl font-black text-white">Dang nhap</h1>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
          className="w-full rounded-xl border border-zinc-700 bg-black/30 px-3 py-2 text-white outline-none focus:border-sky-400/60"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full rounded-xl border border-zinc-700 bg-black/30 px-3 py-2 text-white outline-none focus:border-sky-400/60"
        />
        {error ? <div className="text-sm font-bold text-rose-300">{error}</div> : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-extrabold text-white/90 hover:border-sky-400/50 hover:bg-zinc-700 disabled:opacity-50"
        >
          {loading ? "Dang nhap..." : "Dang nhap"}
        </button>
        <div className="text-sm text-white/65">
          Chua co tai khoan streamer?{" "}
          <Link to="/register" className="text-sky-300 hover:underline">Dang ky</Link>
        </div>
      </form>
    </div>
  );
}
