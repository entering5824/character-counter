import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const here = (relative) => fileURLToPath(new URL(relative, import.meta.url));
export default defineConfig({
  root: here("."),
  envDir: here("."),
  resolve: { alias: { "@": here("../src") } },
  plugins: [react()],
  server: { port: 5174, proxy: { "/api": "http://127.0.0.1:8788" }, fs: { allow: [here("../..")] } },
  build: { outDir: here("../../dist-rebuild"), emptyOutDir: true, rolldownOptions: { input: { main: here("./index.html") } } },
});
