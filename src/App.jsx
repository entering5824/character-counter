import { lazy, Suspense } from "react";
import { Navigate, Outlet, Routes, Route, useLocation, useParams } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Setting from "./pages/Setting.jsx";
import Obs from "./pages/Obs.jsx";
import CharacterDetail from "./pages/CharacterDetail.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import { useAuth } from "./lib/useAuth.js";
import { isGameId } from "./lib/games/registry.js";

const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics.jsx"));
const Showcase = lazy(() => import("./pages/Showcase.jsx"));

function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function RequireRole({ roles }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireValidGame() {
  const { game } = useParams();
  const location = useLocation();
  if (!isGameId(game)) {
    const fallbackPath = location.pathname.replace(`/${game}`, "/zzz");
    return <Navigate to={`${fallbackPath}${location.search}`} replace />;
  }
  return <Outlet />;
}

function LegacyGameRedirect({ route }) {
  const location = useLocation();
  return <Navigate to={`${route}/zzz${location.search}`} replace />;
}

function LegacyCharacterRedirect() {
  const { name } = useParams();
  return <Navigate to={`/character/zzz/${encodeURIComponent(name ?? "")}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/showcase"
        element={(
          <Suspense fallback={<div className="min-h-screen bg-black p-8 text-sm font-bold text-white/50">Đang tải showcase…</div>}>
            <Showcase />
          </Suspense>
        )}
      />

      <Route element={<RequireAuth />}>
        <Route path="/" element={<Home />} />
        <Route path="/obs" element={<LegacyGameRedirect route="/obs" />} />

        <Route element={<RequireValidGame />}>
          <Route path="/obs/:game" element={<Obs />} />
        </Route>

        <Route element={<RequireRole roles={["admin"]} />}>
          <Route
            path="/admin/analytics"
            element={(
              <Suspense fallback={<div className="min-h-screen bg-black p-8 text-sm font-bold text-white/50">Đang tải analytics…</div>}>
                <AdminAnalytics />
              </Suspense>
            )}
          />
          <Route path="/setting" element={<LegacyGameRedirect route="/setting" />} />
          <Route path="/character/:name" element={<LegacyCharacterRedirect />} />
          <Route element={<RequireValidGame />}>
            <Route path="/setting/:game" element={<Setting />} />
            <Route path="/character/:game/:name" element={<CharacterDetail />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
