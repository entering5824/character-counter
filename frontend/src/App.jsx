import { lazy, Suspense } from "react";
import { useMatch } from "react-router-dom";
import ErrorBoundary from "./shared/components/ErrorBoundary.jsx";
import AppRoutes from "./app/AppRoutes.jsx";

const SiteTheme = lazy(() => import("./app/SiteTheme.jsx"));

export default function App() {
  const overlay = useMatch("/obs/:game?");
  const legacyOverlay = useMatch("/en/obs/:game?");
  const routes = <AppRoutes />;
  return (
    <ErrorBoundary>
      {overlay || legacyOverlay ? routes : (
        <Suspense fallback={null}>
          <SiteTheme>{routes}</SiteTheme>
        </Suspense>
      )}
    </ErrorBoundary>
  );
}
