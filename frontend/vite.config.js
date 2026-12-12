import { defineConfig, loadEnv } from "vite";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
const envDir = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig(({ mode }) => ({
  root: fileURLToPath(new URL(".", import.meta.url)),
  envDir,
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    outDir: fileURLToPath(new URL("../dist", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
      },
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router-dom")) return "vendor-react";
          if (id.includes("node_modules/recharts") || id.includes("node_modules/d3")) return "vendor-charts";
          if (id.includes("node_modules/@astryxdesign")) return "vendor-astryx";
          if (id.includes("node_modules/gsap") || id.includes("node_modules/motion")) return "vendor-motion";
          return undefined;
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    proxy: {
      "/api": {
        target: process.env.VITE_DEV_API_TARGET || loadEnv(mode, envDir, "VITE_").VITE_DEV_API_TARGET || "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
}));
