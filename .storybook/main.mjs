import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
export default {
  framework: "@storybook/react-vite",
  stories: ["../stories/**/*.stories.jsx"],
  staticDirs: [
    { from: "../frontend/public/obs-art", to: "/obs-art" },
    { from: "../frontend/public/fonts", to: "/fonts" },
  ],
  viteFinal(config) {
    config.plugins = [...(config.plugins ?? []), react()];
    config.resolve ??= {};
    config.resolve.alias = { ...config.resolve.alias, "@": fileURLToPath(new URL("../frontend/src", import.meta.url)) };
    return config;
  },
};
