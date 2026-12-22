import path from "path";
import { app } from "electron";

import { getLogger } from "./logger";

/**
 * On Windows the app is installed by Squirrel. The login item has to start
 * the stable `Update.exe` stub rather than the versioned app folder, which
 * changes with every installed version.
 */
function getLoginItemOptions(): { path?: string; args?: string[] } {
  if (process.platform !== "win32") {
    return {};
  }

  const exeName = path.basename(process.execPath);
  const updateExe = path.resolve(
    path.dirname(process.execPath),
    "..",
    "Update.exe",
  );

  return { path: updateExe, args: ["--processStart", `"${exeName}"`] };
}

/**
 * Adds the app to or removes it from the programs started at sign-in.
 *
 * @param openAtLogin Whether the app should start when the user signs in
 */
export function applyOpenAtLogin(openAtLogin: boolean) {
  // A development build would register the bare Electron binary
  if (!app.isPackaged) {
    return;
  }

  try {
    app.setLoginItemSettings({ openAtLogin, ...getLoginItemOptions() });
    getLogger().info(`Autostart: open at login set to ${openAtLogin}`);
  } catch (error) {
    getLogger().warn("Autostart: could not update the login item", error);
  }
}

/**
 * Removes the login item. Called while uninstalling, where the logger and
 * the settings store are not available.
 */
export function removeLoginItem() {
  try {
    app.setLoginItemSettings({ openAtLogin: false, ...getLoginItemOptions() });
  } catch (error) {
    // Nothing useful to do during uninstall
  }
}
