import { language } from "./shared/i18n/language.js";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/features/auth/AuthProvider.jsx";
import { GameProvider } from "@/shared/lib/games/GameContext.jsx";
import App from "@/App.jsx";
import { pingHealth } from "@/shared/api/client.js";
import { registerServiceWorker } from "@/shared/lib/serviceWorker.js";
import { initClientSentry } from "@/shared/lib/sentry.js";
import { installAdminHistoryGuard } from "@/features/admin/historyGuard.js";

// Fire-and-forget wake-up ping so the backend can spin up in the background
// without blocking the UI behind a "Waking server..." screen.
document.documentElement.lang = language;
installAdminHistoryGuard();
initClientSentry();
pingHealth().catch(() => {});
registerServiceWorker();

ReactDOM.createRoot(document.getElementById("root")).render(
  <AuthProvider>
    <GameProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </GameProvider>
  </AuthProvider>
);
