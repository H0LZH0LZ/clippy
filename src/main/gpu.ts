import { app } from "electron";
import Store from "electron-store";

import type { SharedState } from "../sharedState";

const isDisabled = isDisabledInSettings();

/**
 * Without graphics acceleration Clippy needs about a third less memory. That
 * can only be decided before the app is ready.
 */
export function applyGpuSetting() {
  if (isDisabled) {
    app.disableHardwareAcceleration();
  }
}

/**
 * What applies since the start, the setting may have changed since then
 */
export function isGpuDisabled(): boolean {
  return isDisabled;
}

/**
 * Read directly: the state manager needs the app to be ready
 */
function isDisabledInSettings(): boolean {
  try {
    return !!new Store<SharedState>().get("settings")?.disableGpu;
  } catch {
    return false;
  }
}

/**
 * Start again right away. The user is there, so it does not count as a start
 * at sign-in.
 */
export function restartApp() {
  app.relaunch({
    args: process.argv.slice(1).filter((arg) => arg !== "--autostart"),
  });
  app.quit();
}
