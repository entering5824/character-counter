import ErrorBoundary from "./shared/components/ErrorBoundary.jsx";
import AppRoutes from "./app/AppRoutes.jsx";

export default function App() {
  return (
    <ErrorBoundary>
      <AppRoutes />
    </ErrorBoundary>
  );
}
