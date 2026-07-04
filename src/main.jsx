import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./lib/auth.jsx";
import { GameProvider } from "./lib/gameContext.jsx";
import App from "./App.jsx";
import { pingHealth } from "./lib/stateApi.js";
import "./index.css";

// Fire-and-forget wake-up ping so the backend can spin up in the background
// without blocking the UI behind a "Waking server..." screen.
pingHealth().catch(() => {});

ReactDOM.createRoot(document.getElementById("root")).render(
  <AuthProvider>
    <GameProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </GameProvider>
  </AuthProvider>
);
