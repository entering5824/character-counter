import { build, defineConfig, loadEnv } from "vite";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
const envDir = fileURLToPath(new URL("..", import.meta.url));
const root = fileURLToPath(new URL(".", import.meta.url));
const resolve = { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } };

// Astryx ships a single StyleX sheet for every component. Collect the static
// class names across all JS chunks, including lazy routes, before CSS hashing.
async function astryxStyles(mode) {
  const result = await build({
    configFile: false,
    root, resolve, envDir, mode, logLevel: "error",
    plugins: [react(), {
      name: "skip-style-scan-css", enforce: "pre",
      load(id) { if (id.endsWith(".css")) return ""; },
    }],
    build: { write: false, minify: false, copyPublicDir: false },
  });
  const classes = new Set();
  for (const bundle of [result].flat()) {
    if (!("output" in bundle)) throw new Error("Expected a completed style scan");
    for (const chunk of bundle.output) {
      if (chunk.type !== "chunk") continue;
      for (const name of chunk.code.match(/x[a-z0-9]+/g) ?? []) classes.add(name);
    }
  }
  return {
    postcssPlugin: "filter-astryx-styles",
    AtRule: {
      layer(layer) {
        if (layer.params !== "astryx-base" || !layer.nodes) return;
        layer.walkRules(rule => {
          const match = /^\.(x[a-z0-9]+)(?=:|$)/.exec(rule.selector);
          if (match && !rule.selector.includes(",") && !classes.has(match[1])) rule.remove();
        });
      },
    },
  };
}

export default defineConfig(async ({ mode, command, isPreview }) => ({
  define: {
    __SENTRY_DEBUG__: "false", __SENTRY_TRACING__: "false",
    "import.meta.env.VITE_RENDER_COMMIT": JSON.stringify(process.env.RENDER_GIT_COMMIT || ""),
  },
  css: command === "build" && !isPreview
    ? { postcss: { plugins: [await astryxStyles(mode)] } } : undefined,
  root, resolve, envDir,
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    outDir: fileURLToPath(new URL("../dist", import.meta.url)),
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
      },
      output: {
        chunkFileNames: chunk => chunk.facadeModuleId?.replaceAll("\\", "/").includes("/i18n/resources/")
          ? "assets/locales/[name]-[hash].js" : "assets/[name]-[hash].js",
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router-dom")) return "vendor-react";
          if (id.includes("node_modules/motion")) return "vendor-motion";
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
