import { defineConfig, Plugin } from "vite";

/**
 * "conf", which stores the settings, removes its own file from the cache of
 * loaded modules. Bundled, that is the whole main process: whatever is loaded
 * later, like the libraries of the providers, would start it a second time.
 */
function keepMainInCache(): Plugin {
  const command = "delete require.cache[__filename];";

  return {
    name: "keep-main-in-cache",
    enforce: "pre",
    transform(code, id) {
      if (!/node_modules[\\/]conf[\\/]/.test(id) || !code.includes(command)) {
        return undefined;
      }

      return { code: code.replace(command, ""), map: null };
    },
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (
          file.type === "chunk" &&
          file.code.includes("delete require.cache[__filename]")
        ) {
          this.error(`${file.fileName} would remove itself from the cache`);
        }
      }
    },
  };
}

// https://vitejs.dev/config
export default defineConfig({
  plugins: [keepMainInCache()],
  build: {
    rollupOptions: {
      external: ["electron-log"],
    },
    sourcemap: true,
  },
});
