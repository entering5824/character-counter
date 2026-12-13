import { translate } from "../shared/i18n/language.js";
import LanguageSwitch from "../shared/i18n/LanguageSwitch.jsx";
import { lazy, Suspense } from "react";
import { Link, Navigate, Outlet, Routes, Route, useLocation, useParams } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthProvider.jsx";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { isGameId, getGameConfig } from "@/shared/lib/games/registry.js";
import ObsOnboarding from "@/features/obs/ObsOnboarding.jsx";
import { useGame } from "@/shared/lib/games/GameContext.jsx";
import DashboardStateProvider from "@/features/dashboard/DashboardStateProvider.jsx";
import RebuiltPublicApp from "../features/public/PublicApp.jsx";

const DashboardPage = lazy(() => import("../pages/DashboardPage.jsx"));
const ObsPage = lazy(() => import("../pages/ObsPage.jsx"));
const LoginPage = lazy(() => import("../pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("../pages/RegisterPage.jsx"));
const AdminApp = lazy(() => import("../features/admin/AdminApp.jsx"));

function RouteFallback({ label = translate("Đang tải…") }) {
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
  const { isAuthenticated, authReady } = useAuth();
  const location = useLocation();
  if (!authReady) return <RouteFallback label={translate("Đang xác minh quyền…")} />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}


/** @param {{capability?: string}} props */
function RequirePrivateCapability({ capability = PRIVATE_CAPABILITIES.CONTROL }) {
  const { authReady, hasPrivateCapability } = useAuth();
  if (!authReady) return <RouteFallback label={translate("Đang xác minh quyền…")} />;
  if (!hasPrivateCapability(capability)) return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireDashboardState() {
  return (
    <DashboardStateProvider>
      <Outlet />
    </DashboardStateProvider>
  );
}

function RequireValidGame() {
  const { game } = useParams();
  if (!isGameId(game)) {
    return <InvalidGame />;
  }
  return <Outlet />;
}

function RequireAdminAnalytics() {
  const { authReady, hasPrivateCapability } = useAuth();
  const location = useLocation();
  const section = new URLSearchParams(location.search).get("section");
  const required = section === "operations" ? PRIVATE_CAPABILITIES.OPERATIONS : PRIVATE_CAPABILITIES.ANALYTICS;
  if (!authReady) return <RouteFallback label={translate("Đang xác minh quyền…")} />;
  if (hasPrivateCapability(required)) return <Outlet />;
  if (required === PRIVATE_CAPABILITIES.ANALYTICS && hasPrivateCapability(PRIVATE_CAPABILITIES.CONTROL)) return <Navigate to="/admin/accounts" replace />;
  return <Navigate to="/" replace />;
}

function AdminRoutePage() {
  return <LazyPage label={translate("Đang tải quản trị…")}><AdminApp /></LazyPage>;
}

function AdminHomeRedirect() {
  const { authReady, hasPrivateCapability } = useAuth();
  if (!authReady) return <RouteFallback label={translate("Đang xác minh quyền…")} />;
  const target = hasPrivateCapability(PRIVATE_CAPABILITIES.CATALOG) ? "/admin/zzz/characters"
    : hasPrivateCapability(PRIVATE_CAPABILITIES.SETTINGS) ? "/admin/zzz/settings"
      : hasPrivateCapability(PRIVATE_CAPABILITIES.CONTROL) ? "/admin/accounts"
        : hasPrivateCapability(PRIVATE_CAPABILITIES.OPERATIONS) ? "/admin/analytics?section=operations" : "/admin/analytics";
  return <Navigate to={target} replace />;
}

function InvalidGame() {
  const english = useLocation().pathname.toLowerCase().startsWith("/en/");
  const { isAuthenticated } = useAuth();
  const { game } = useParams();
  return (
    <div className="app-canvas flex min-h-screen items-center justify-center p-6 text-white">
      <main className="cc-panel-strong w-full max-w-xl p-8 text-center">
        <LanguageSwitch />
        <p className="cc-eyebrow">GAME ROUTE</p>
        <h1 className="mt-3 text-3xl font-black">{english ? "Unsupported game" : translate("Game không được hỗ trợ")}</h1>
        <p className="mt-3 text-[var(--cc-text-secondary)]">{english ? `Game “${game}” was not found.` : translate("Không tìm thấy game “{}” trong đường dẫn này.", game)}</p>
        <Link className="cc-button-accent mt-6 inline-flex" to={isAuthenticated ? "/" : "/showcase"}>
          {english ? (isAuthenticated ? "Home" : "Showcase") : (isAuthenticated ? translate("Về trang chủ") : translate("Về Showcase"))}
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
        <LanguageSwitch />
        <p className="cc-eyebrow">404</p>
        <h1 className="mt-3 text-3xl font-black">{translate("Không tìm thấy trang")}</h1>
        <p className="mt-3 text-white/60">{translate("URL này không tồn tại hoặc đã được di chuyển.")}</p>
        <Link className="cc-button-accent mt-6 inline-flex rounded-full px-5 py-2.5 text-sm font-bold" to={isAuthenticated ? "/" : "/showcase"}>
          {isAuthenticated ? translate("Về trang chủ") : translate("Về Showcase")}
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
        <Route path="/login" element={<LazyPage label={translate("Đang tải đăng nhập…")}><LoginPage /></LazyPage>} />
        <Route path="/register" element={<LazyPage label={translate("Đang tải đăng ký…")}><RegisterPage /></LazyPage>} />
        <Route path="/showcase" element={<RebuiltPublicApp />} />
        <Route path="/u/:owner" element={<LegacyPublicProfileRedirect />} />
        <Route path="/u/:owner/:game" element={<RebuiltPublicApp />} />

        <Route path="/en/obs" element={<LegacyGameRedirect route="/en/obs" />} />
        <Route path="/obs" element={<LegacyGameRedirect route="/obs" />} />
        <Route element={<RequireValidGame />}>
          <Route path="/en/obs/:game" element={<LazyPage label="Loading OBS overlay…"><ObsPage language="en" /></LazyPage>} />
          <Route path="/obs/:game" element={<LazyPage label={translate("Đang tải Overlay OBS…")}><ObsPage /></LazyPage>} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<RequireDashboardState />}>
            <Route path="/" element={<LazyPage label={translate("Đang tải bộ đếm…")}><DashboardPage /></LazyPage>} />

          </Route>

          <Route path="/admin" element={<AdminHomeRedirect />} />
          <Route element={<RequirePrivateCapability capability={PRIVATE_CAPABILITIES.CATALOG} />}>
            <Route element={<RequireValidGame />}>
              <Route path="/admin/:game/characters/*" element={<AdminRoutePage />} />
              <Route path="/admin/:game/roster" element={<AdminRoutePage />} />
              <Route path="/admin/:game/assets" element={<AdminRoutePage />} />
              <Route path="/admin/:game/scores" element={<AdminRoutePage />} />
              <Route path="/admin/:game/backup" element={<AdminRoutePage />} />
              <Route path="/admin/:game/integrity" element={<AdminRoutePage />} />
              <Route path="/admin/:game/health" element={<AdminRoutePage />} />
              <Route path="/admin/:game/import" element={<AdminRoutePage />} />
            </Route>
          </Route>
          <Route element={<RequirePrivateCapability capability={PRIVATE_CAPABILITIES.SETTINGS} />}>
            <Route element={<RequireValidGame />}>
              <Route path="/admin/:game/settings" element={<AdminRoutePage />} />
            </Route>
          </Route>
          <Route element={<RequirePrivateCapability capability={PRIVATE_CAPABILITIES.CONTROL} />}>
            <Route path="/admin/accounts" element={<AdminRoutePage />} />
          </Route>
          <Route element={<RequireAdminAnalytics />}>
            <Route path="/admin/analytics" element={<AdminRoutePage />} />
          </Route>

        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
