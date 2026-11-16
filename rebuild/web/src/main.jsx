import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import PublicApp from "./PublicApp.jsx";
import "./styles.css";

const path = window.location.pathname;
const isPublicPage = path === "/showcase" || path.startsWith("/u/");
createRoot(document.getElementById("root")).render(<React.StrictMode>{isPublicPage ? <PublicApp /> : <App />}</React.StrictMode>);
