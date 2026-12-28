import { publicCopy, paths, resources } from "../../../shared/publicPages.js";
import { translate, language } from "../shared/i18n/language.js";
import LanguageSwitch from "../shared/i18n/LanguageSwitch.jsx";
import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Outlet, Routes, Route, useLocation, useParams } from "react-router-dom";
import { useAuth } from "@/features/auth/authContext.js";
import { PRIVATE_CAPABILITIES } from "@/shared/lib/privateAccess.js";
import { isGameId } from "@/shared/lib/games/registry.js";
import RebuiltPublicApp from "../features/public/PublicApp.jsx";

const ProjectPage = lazy(() => import("../features/public/ProjectPage.jsx"));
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

function LazyPage({ children, label, auth = false }) {
  const fallback = auth ? <div className="cc-auth-shell min-h-screen" role="status" aria-label={label}>
    <div className="cc-auth-layout" aria-hidden="true">
      <div className="cc-auth-skeleton"/><div className="cc-auth-skeleton"/>
    </div>
  </div> : <RouteFallback label={label}/>;
  return <Suspense fallback={fallback}>{children}</Suspense>;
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


function RequireValidGame({ overlay = false }) {
  const { game } = useParams();
  if (!isGameId(game)) {
    if (overlay) return <div lang="en" role="status">Unsupported game</div>;
    return <InvalidGame />;
  }
  return <Outlet />;
}

function AdminRoutePage() {
  return <LazyPage label={translate("Đang tải quản trị…")}><AdminApp /></LazyPage>;
}

function AdminHomeRedirect() {
  const { authReady, hasPrivateCapability } = useAuth();
  if (!authReady) return <RouteFallback label={translate("Đang xác minh quyền…")} />;
  return <Navigate to={hasPrivateCapability(PRIVATE_CAPABILITIES.CATALOG) ? "/admin/zzz/roster" : "/"} replace />;
}

function InvalidGame() {
  const { isAuthenticated } = useAuth();
  const { game } = useParams();
  return (
    <div className="app-canvas flex min-h-screen items-center justify-center p-6 text-white">
      <main className="cc-panel-strong w-full max-w-xl p-8 text-center">
        <LanguageSwitch />
        <p className="cc-eyebrow">GAME ROUTE</p>
        <h1 className="mt-3 text-3xl font-black">{translate("Game không được hỗ trợ")}</h1>
        <p className="mt-3 text-[var(--cc-text-secondary)]">{translate("Không tìm thấy game “{}” trong đường dẫn này.", game)}</p>
        <Link className="cc-button-accent mt-6 inline-flex" to={isAuthenticated ? "/" : "/showcase"}>
          {isAuthenticated ? translate("Về trang chủ") : translate("Về Showcase")}
        </Link>
      </main>
    </div>
  );
}

function LegacyObsRedirect() {
  const { game = "zzz" } = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: `/obs/${encodeURIComponent(game)}`, search, hash }} replace />;
}

function LegacyPublicProfileRedirect() {
  const { owner } = useParams();
  return <Navigate to={`/u/${encodeURIComponent(owner ?? "")}/zzz`} replace />;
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

const pageTitles = {
  "": "Bộ đếm", login: "Đăng nhập", register: "Đăng ký", admin: "Quản trị",
  privacy: "Quyền riêng tư", terms: "Điều khoản", takedown: "Gỡ nội dung",
  account: "Tài khoản", showcase: "Showcase", obs: "Overlay OBS",
};

export default function AppRoutes() {
  const { authReady, isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    if (paths.includes(pathname) && !(pathname === "/" && isAuthenticated)) {
      document.title = publicCopy(language).pages[pathname][0] + " | Character Counter";
      return;
    }
    const section = pathname.split("/")[1];
    if (section === "u") return; // Public profiles set their own title.
    const title = Object.hasOwn(pageTitles, section) ? pageTitles[section] : "Không tìm thấy trang";
    document.title = translate(title) + " | Character Counter";
  }, [pathname, isAuthenticated]);

  return (
    <>
      <Routes>
        <Route path="/login" element={<LazyPage auth label={translate("Đang tải đăng nhập…")}><LoginPage /></LazyPage>} />
        <Route path="/register" element={<LazyPage auth label={translate("Đang tải đăng ký…")}><RegisterPage /></LazyPage>} />
        {["privacy", "terms", "takedown"].map(page =>
          <Route key={page} path={"/" + page} element={<LazyPage label={translate("Đang tải…")}><ProjectPage page={page}/></LazyPage>}/>)}
        {resources.map(path => <Route key={path} path={path} element={<RebuiltPublicApp />} />)}
        <Route path="/showcase" element={<RebuiltPublicApp />} />
        <Route path="/u/:owner" element={<LegacyPublicProfileRedirect />} />
        <Route path="/u/:owner/:game" element={<RebuiltPublicApp />} />

        <Route path="/en/obs/:game?" element={<LegacyObsRedirect />} />
        <Route path="/obs" element={<LegacyObsRedirect />} />
        <Route element={<RequireValidGame overlay />}>
          <Route path="/obs/:game" element={<LazyPage label="Loading OBS overlay…"><ObsPage /></LazyPage>} />
        </Route>

        <Route path="/" element={!authReady ? <RouteFallback /> : isAuthenticated ? <LazyPage label={translate("Đang tải bộ đếm…")}><DashboardPage /></LazyPage> : <RebuiltPublicApp />} />
        <Route element={<RequireAuth />}>
          <Route path="/account" element={<LazyPage label={translate("Đang tải…")}><ProjectPage page="account"/></LazyPage>}/>


          <Route path="/admin" element={<AdminHomeRedirect />} />
          <Route element={<RequirePrivateCapability capability={PRIVATE_CAPABILITIES.CATALOG} />}>
            <Route element={<RequireValidGame />}>
              <Route path="/admin/:game/roster" element={<AdminRoutePage />} />
            </Route>
          </Route>

        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
