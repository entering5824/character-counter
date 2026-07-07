import { lazy, Suspense } from "react";
import { Navigate, Outlet, Routes, Route, useLocation, useParams } from "react-router-dom";
import { useAuth } from "./lib/useAuth.js";
import { isGameId } from "./lib/games/registry.js";
import { PERMISSIONS, hasAnyPermission } from "./lib/rbac.js";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

const Home = lazy(() => import("./pages/Home.jsx"));
const Setting = lazy(() => import("./pages/Setting.jsx"));
const Obs = lazy(() => import("./pages/Obs.jsx"));
const CharacterDetail = lazy(() => import("./pages/CharacterDetail.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics.jsx"));
const Showcase = lazy(() => import("./pages/Showcase.jsx"));
const ObsPresetBuilder = lazy(() => import("./pages/ObsPresetBuilder.jsx"));
const PublicProfile = lazy(() => import("./pages/PublicProfile.jsx"));

function RouteFallback({ label = "Đang tải…" }) {
  return (
    <div className="app-canvas min-h-screen p-6 text-white" role="status" aria-live="polite">
      <div className="mx-auto w-full max-w-[1500px] animate-pulse">
        <div className="mb-8 h-14 rounded-2xl border border-white/5 bg-white/[.035]" />
        <div className="grid grid-cols-[280px_1fr] gap-6 max-[800px]:grid-cols-1">
          <div className="h-[430px] rounded-2xl border border-white/5 bg-white/[.035]" />
          <div className="space-y-5">
            <div className="h-8 w-52 rounded-lg bg-white/[.07]" />
            <div className="grid grid-cols-4 gap-4 max-sm:grid-cols-2">
              {[0, 1, 2, 3].map((item) => <div key={item} className="h-24 rounded-2xl border border-white/5 bg-white/[.035]" />)}
            </div>
            <div className="grid grid-cols-3 gap-4 max-md:grid-cols-2 max-sm:grid-cols-1">
              {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-44 rounded-2xl border border-white/5 bg-white/[.035]" />)}
            </div>
          </div>
        </div>
        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
}

function LazyPage({ children, label }) {
  return <Suspense fallback={<RouteFallback label={label} />}>{children}</Suspense>;
}

function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function RequirePermission({ permissions }) {
  const { user } = useAuth();
  if (!user || !hasAnyPermission(user, permissions)) return <Navigate to="/" replace />;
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

function LegacyPublicProfileRedirect() {
  const { owner } = useParams();
  return <Navigate to={`/u/${encodeURIComponent(owner ?? "")}`} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<LazyPage label="Đang tải đăng nhập…"><Login /></LazyPage>} />
        <Route path="/register" element={<LazyPage label="Đang tải đăng ký…"><Register /></LazyPage>} />
        <Route path="/showcase" element={<LazyPage label="Đang tải trang giới thiệu…"><Showcase /></LazyPage>} />
        <Route path="/u/:owner/:game" element={<LegacyPublicProfileRedirect />} />
        <Route path="/u/:owner" element={<LazyPage label="Đang tải hồ sơ…"><PublicProfile /></LazyPage>} />

        <Route path="/obs" element={<LegacyGameRedirect route="/obs" />} />
        <Route element={<RequireValidGame />}>
          <Route path="/obs/:game" element={<LazyPage label="Đang tải Overlay OBS…"><Obs /></LazyPage>} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="/" element={<LazyPage label="Đang tải bộ đếm…"><Home /></LazyPage>} />

          <Route element={<RequirePermission permissions={[PERMISSIONS.ANALYTICS_READ, PERMISSIONS.SETTINGS_WRITE, PERMISSIONS.EQUIPMENT_WRITE, PERMISSIONS.OBS_PRESET_WRITE]} />}>
            <Route path="/admin/analytics" element={<LazyPage label="Đang tải thống kê…"><AdminAnalytics /></LazyPage>} />
            <Route path="/setting" element={<LegacyGameRedirect route="/setting" />} />
            <Route path="/obs-builder" element={<LegacyGameRedirect route="/obs-builder" />} />
            <Route path="/character/:name" element={<LegacyCharacterRedirect />} />
            <Route element={<RequireValidGame />}>
              <Route path="/setting/:game" element={<LazyPage label="Đang tải cài đặt…"><Setting /></LazyPage>} />
              <Route path="/obs-builder/:game" element={<LazyPage label="Đang tải trình dựng OBS…"><ObsPresetBuilder /></LazyPage>} />
              <Route path="/character/:game/:name" element={<LazyPage label="Đang tải nhân vật…"><CharacterDetail /></LazyPage>} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}
