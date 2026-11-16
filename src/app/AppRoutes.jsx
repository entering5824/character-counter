import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Outlet, Routes, Route, useLocation, useParams } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { isGameId, getGameConfig } from "@/shared/lib/games/registry.js";
import ObsOnboarding from "@/features/obs/ObsOnboarding.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import DashboardStateProvider from "@/features/dashboard/DashboardStateProvider.jsx";
import RebuiltPublicApp from "../../rebuild/web/src/PublicApp.jsx";

const DashboardPage = lazy(() => import("../pages/DashboardPage.jsx"));
const ObsPage = lazy(() => import("../pages/ObsPage.jsx"));
const LoginPage = lazy(() => import("../pages/LoginPage.jsx"));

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


function RequirePrivateCapability({ capability = PRIVATE_CAPABILITIES.CONTROL }) {
  const { authReady, hasPrivateCapability } = useAuth();
  if (!authReady) return <RouteFallback label="Đang xác minh quyền…" />;
  if (!hasPrivateCapability(capability)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireAnyPrivateCapability({ capabilities }) {
  const { authReady, hasPrivateCapability } = useAuth();
  if (!authReady) return <RouteFallback label="Đang xác minh quyền…" />;
  if (!capabilities.some((capability) => hasPrivateCapability(capability))) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireDashboardState() {
  return (
    <DashboardStateProvider>
      <Outlet />
    </DashboardStateProvider>
  );
}

function SettingSectionRedirect() {
  const { game } = useParams();
  return <Navigate to={`/setting/${game}/display`} replace />;
}

function RebuiltAdminRedirect() {
  const { game } = useParams();
  const location = useLocation();
  useEffect(() => {
    const query = new URLSearchParams();
    if (isGameId(game)) query.set("game", game);
    if (location.pathname.startsWith("/setting/")) query.set("view", "settings");
    window.location.replace(`/admin.html${query.size ? `?${query}` : ""}`);
  }, [game, location.pathname]);
  return <RouteFallback label="Đang mở công cụ quản trị mới…" />;
}

function AdminCharactersRedirect() {
  const { game } = useParams();
  return <Navigate to={`/admin/characters/${game}/catalog`} replace />;
}

function RequireValidGame() {
  const { game } = useParams();
  if (!isGameId(game)) {
    return <InvalidGame />;
  }
  return <Outlet />;
}

function InvalidGame() {
  const { isAuthenticated } = useAuth();
  const { game } = useParams();
  return (
    <div className="app-canvas flex min-h-screen items-center justify-center p-6 text-white">
      <main className="cc-panel-strong w-full max-w-xl p-8 text-center">
        <p className="cc-eyebrow">GAME ROUTE</p>
        <h1 className="mt-3 text-3xl font-black">Game không được hỗ trợ</h1>
        <p className="mt-3 text-[var(--cc-text-secondary)]">Không tìm thấy game “{game}” trong đường dẫn này.</p>
        <Link className="cc-button-accent mt-6 inline-flex" to={isAuthenticated ? "/" : "/showcase"}>
          {isAuthenticated ? "Về trang chủ" : "Về Showcase"}
        </Link>
      </main>
    </div>
  );
}

function LegacyGameRedirect({ route }) {
  const location = useLocation();
  return <Navigate to={`${route}/zzz${location.search}`} replace />;
}

function LegacyPublicProfileRedirect() {
  const { owner } = useParams();
  return <Navigate to={`/u/${encodeURIComponent(owner ?? "")}/zzz`} replace />;
}

function GlobalObsOnboarding() {
  const { user, authReady } = useAuth();
  const { gameId } = useGame();
  const location = useLocation();
  if (!authReady || !user) return null;
  return <ObsOnboarding gameId={gameId} gameLabel={getGameConfig(gameId).label} username={user?.username} autoOpen={location.pathname === "/"} />;
}

function NotFound() {
  const { isAuthenticated } = useAuth();
  return (
    <div className="app-canvas flex min-h-screen items-center justify-center p-6 text-white">
        <main className="cc-panel-strong w-full max-w-xl p-8 text-center">
        <p className="cc-eyebrow">404</p>
        <h1 className="mt-3 text-3xl font-black">Không tìm thấy trang</h1>
        <p className="mt-3 text-white/60">URL này không tồn tại hoặc đã được di chuyển.</p>
        <Link className="cc-button-accent mt-6 inline-flex rounded-full px-5 py-2.5 text-sm font-bold" to={isAuthenticated ? "/" : "/showcase"}>
          {isAuthenticated ? "Về trang chủ" : "Về Showcase"}
        </Link>
      </main>
    </div>
  );
}

export default function AppRoutes() {
  return (
    <>
      <GlobalObsOnboarding />
      <Routes>
        <Route path="/login" element={<LazyPage label="Đang tải đăng nhập…"><LoginPage /></LazyPage>} />
        <Route path="/register" element={<Navigate to="/login" replace />} />
        <Route path="/showcase" element={<RebuiltPublicApp />} />
        <Route path="/u/:owner" element={<LegacyPublicProfileRedirect />} />
        <Route path="/u/:owner/:game" element={<RebuiltPublicApp />} />

        <Route path="/obs" element={<LegacyGameRedirect route="/obs" />} />
        <Route element={<RequireValidGame />}>
          <Route path="/obs/:game" element={<LazyPage label="Đang tải Overlay OBS…"><ObsPage /></LazyPage>} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<RequireDashboardState />}>
            <Route path="/" element={<LazyPage label="Đang tải bộ đếm…"><DashboardPage /></LazyPage>} />

            <Route element={<RequirePrivateCapability capability={PRIVATE_CAPABILITIES.SETTINGS} />}>
              <Route path="/setting" element={<LegacyGameRedirect route="/setting" />} />
              <Route element={<RequireValidGame />}>
                <Route path="/setting/:game" element={<SettingSectionRedirect />} />
              <Route path="/setting/:game/:section" element={<RebuiltAdminRedirect />} />
              </Route>
            </Route>
          </Route>

          <Route element={<RequireAnyPrivateCapability capabilities={[PRIVATE_CAPABILITIES.ANALYTICS, PRIVATE_CAPABILITIES.OPERATIONS, PRIVATE_CAPABILITIES.CONTROL]} />}>
            <Route path="/admin/analytics" element={<RebuiltAdminRedirect />} />
          </Route>
          <Route element={<RequirePrivateCapability capability={PRIVATE_CAPABILITIES.CATALOG} />}>
            <Route element={<RequireValidGame />}>
              <Route path="/admin/characters/:game" element={<AdminCharactersRedirect />} />
              <Route path="/admin/characters/:game/*" element={<RebuiltAdminRedirect />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
