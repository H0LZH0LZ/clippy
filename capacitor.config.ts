import type { CapacitorConfig } from "@capacitor/cli";

// The Android app: the interface of the desktop app in a web view, see mobile/
const config: CapacitorConfig = {
  appId: "io.github.h0lzh0lz.clippy",
  appName: "Clippy",
  webDir: "mobile/dist",
};

export default config;
