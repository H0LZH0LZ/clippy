import fs from "fs";
import path from "path";
import { app } from "electron";

import { getLogger } from "./logger";

// Passed by the login item, to tell it apart from a start by the user
const AUTOSTART_ARG = "--autostart";

/**
 * Check if the app was started at sign-in and not by the user
 *
 * @param argv The arguments the app was started with
 */
export function isAutostart(argv: string[]): boolean {
  return argv.includes(AUTOSTART_ARG);
}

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

  return {
    path: updateExe,
    // Without quotes: Electron adds them where they are needed. Quotes of our
    // own would become part of the name, and nothing would start.
    args: ["--processStart", exeName, "--process-start-args", AUTOSTART_ARG],
  };
}

/**
 * Linux desktops start what is in this folder. Electron does not support it.
 */
function applyLinuxAutostart(openAtLogin: boolean) {
  const folder = path.join(app.getPath("appData"), "autostart");
  const file = path.join(folder, "clippy.desktop");

  if (!openAtLogin) {
    fs.rmSync(file, { force: true });
    return;
  }

  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(
    file,
    [
      "[Desktop Entry]",
      "Type=Application",
      "Name=Clippy",
      `Exec="${process.execPath}" --ozone-platform=x11 ${AUTOSTART_ARG}`,
      "Terminal=false",
      "",
    ].join("\n"),
  );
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
    if (process.platform === "linux") {
      applyLinuxAutostart(openAtLogin);
    } else {
      app.setLoginItemSettings({ openAtLogin, ...getLoginItemOptions() });
    }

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
