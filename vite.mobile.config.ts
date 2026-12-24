import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

import packageJson from "./package.json";

// The interface of the Android app, see mobile/ and capacitor.config.ts
export default defineConfig({
  root: path.resolve(__dirname, "mobile"),
  base: "./",
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  build: {
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: path.resolve(__dirname, "mobile/index.html"),
        // The character on top of other apps
        overlay: path.resolve(__dirname, "mobile/overlay.html"),
      },
    },
  },
});
