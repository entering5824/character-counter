import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({ root: "rebuild/web", plugins: [react()], server: { port: 5174, proxy: { "/api": "http://127.0.0.1:8788" } }, build: { outDir: "../../dist-rebuild", emptyOutDir: true, rollupOptions: { input: { main: resolve("rebuild/web/index.html"), admin: resolve("rebuild/web/admin.html") } } } });
