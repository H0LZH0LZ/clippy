import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

import packageJson from "./package.json";

// The live version on the project page, see tools/build-site.sh
export default defineConfig({
  root: path.resolve(__dirname, "demo"),
  // It is not served from the top of the domain
  base: "./",
  plugins: [react()],
  define: {
    __ELECTRON_VERSION__: JSON.stringify(packageJson.devDependencies.electron),
  },
  build: {
    emptyOutDir: true,
  },
});
