import { language } from "./shared/i18n/language.js";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Theme } from "@astryxdesign/core/theme";
import { gothicTheme } from "@astryxdesign/theme-gothic/built";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { AuthProvider } from "@/features/auth/AuthProvider.jsx";
import { GameProvider } from "@/shared/lib/games/GameContext.jsx";
import App from "@/App.jsx";
import { pingHealth } from "@/shared/api/client.js";
import { registerServiceWorker } from "@/shared/lib/serviceWorker.js";
import { initClientSentry } from "@/shared/lib/sentry.js";
import { installAdminHistoryGuard } from "@/features/admin/historyGuard.js";
import "./index.css";
import "@/features/dashboard/counter-polish.css";
import "@/features/dashboard/dashboard-refresh.css";
import "@/features/dashboard/LimitedCharacterCard.css";

// Fire-and-forget wake-up ping so the backend can spin up in the background
// without blocking the UI behind a "Waking server..." screen.
document.documentElement.lang = language;
installAdminHistoryGuard();
initClientSentry();
pingHealth().catch(() => {});
registerServiceWorker();

ReactDOM.createRoot(document.getElementById("root")).render(
  <Theme theme={gothicTheme} mode="dark">
    <ToastViewport position="bottomEnd" maxVisible={3}>
      <AuthProvider>
        <GameProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </GameProvider>
      </AuthProvider>
    </ToastViewport>
  </Theme>
);

