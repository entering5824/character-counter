import React from "react";
import { createRoot } from "react-dom/client";
import App from "../features/preview/PreviewApp.jsx";
import PublicApp from "../features/public/PublicApp.jsx";
import "../shared/management/styles.css";

const path = window.location.pathname;
const isPublicPage = path === "/showcase" || path.startsWith("/u/");
createRoot(document.getElementById("root")).render(<React.StrictMode>{isPublicPage ? <PublicApp /> : <App />}</React.StrictMode>);
