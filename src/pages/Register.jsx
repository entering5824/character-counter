import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import MagicBento from "../components/MagicBento.jsx";
import { useAuth } from "../lib/useAuth.js";

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [streamerProof, setStreamerProof] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!streamerProof.trim()) {
      setError("Vui long nhap ten kenh hoac bang chung ban la streamer.");
      return;
    }

    setLoading(true);
    try {
      await register(username, password, streamerProof);
      navigate("/login", { replace: true });
    } catch {
      setError("Dang ky that bai. Ten dang nhap co the da ton tai hoac thieu thong tin streamer.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f10] px-4 py-8 text-white">
      <div className="mx-auto grid min-h-[calc(100vh-64px)] w-full max-w-7xl grid-cols-[minmax(340px,420px)_minmax(0,1fr)] items-center gap-8 max-[920px]:grid-cols-1 max-[920px]:items-start">
        <form onSubmit={onSubmit} className="w-full space-y-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_18px_60px_rgba(0,0,0,0.28)]">
          <h1 className="text-xl font-black text-white">Dang ky streamer</h1>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Ten dang nhap"
            required
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950/35 px-3 py-2 text-white outline-none transition focus:border-violet-400/70 focus:ring-2 focus:ring-violet-500/15"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mat khau"
            required
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950/35 px-3 py-2 text-white outline-none transition focus:border-violet-400/70 focus:ring-2 focus:ring-violet-500/15"
          />
          <textarea
            value={streamerProof}
            onChange={(e) => setStreamerProof(e.target.value)}
            placeholder="Ten kenh / link livestream / bang chung ban la streamer"
            rows={3}
            required
            className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-950/35 px-3 py-2 text-white outline-none transition focus:border-violet-400/70 focus:ring-2 focus:ring-violet-500/15"
          />
          <p className="text-xs font-semibold leading-relaxed text-white/50">
            Chi ap dung cho tai khoan dang ky moi. Tai khoan da tao truoc do van dang nhap binh thuong.
          </p>
          {error ? <div className="text-sm font-bold text-rose-300">{error}</div> : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl border border-violet-500/50 bg-violet-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(124,58,237,0.2)] transition hover:bg-violet-700 disabled:opacity-50"
          >
            {loading ? "Dang ky..." : "Dang ky"}
          </button>
          <div className="text-sm text-white/65">
            Da co tai khoan?{" "}
            <Link to="/login" className="font-bold text-sky-300 hover:underline">Dang nhap</Link>
          </div>
        </form>
        <MagicBento />
      </div>
    </div>
  );
}
