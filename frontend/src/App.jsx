import { lazy, Suspense } from "react";
import { gamePaths } from "../../shared/publicPages.js";
import { useAuth } from "./features/auth/authContext.js";
import { useLocation, useMatch } from "react-router-dom";
import ErrorBoundary from "./shared/components/ErrorBoundary.jsx";
import AppRoutes from "./app/AppRoutes.jsx";

const SiteTheme = lazy(() => import("./app/SiteTheme.jsx"));

export default function App() {
  const { pathname } = useLocation();
  const { authReady, isAuthenticated } = useAuth();
  const landing = (pathname === "/" && authReady && !isAuthenticated) || Object.hasOwn(gamePaths, pathname);
  const overlay = useMatch("/obs/:game?");
  const legacyOverlay = useMatch("/en/obs/:game?");
  const routes = <AppRoutes />;
  return (
    <ErrorBoundary>
      {landing || overlay || legacyOverlay ? routes : (
        <Suspense fallback={null}>
          <SiteTheme>{routes}</SiteTheme>
        </Suspense>
      )}
    </ErrorBoundary>
  );
}
