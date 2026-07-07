import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Theme } from "@astryxdesign/core/theme";
import { gothicTheme } from "@astryxdesign/theme-gothic/built";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { AuthProvider } from "./lib/auth.jsx";
import { GameProvider } from "./lib/gameContext.jsx";
import App from "./App.jsx";
import { pingHealth } from "./lib/stateApi.js";
import { registerServiceWorker } from "./lib/serviceWorker.js";
import { initClientSentry } from "./lib/sentry.js";
import "./index.css";

// Fire-and-forget wake-up ping so the backend can spin up in the background
// without blocking the UI behind a "Waking server..." screen.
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
