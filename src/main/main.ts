import { shouldQuit } from "./squirrel-startup";

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (shouldQuit) {
  app.quit();
}

import { app, BrowserWindow } from "electron";
import { setupIpcListeners } from "./ipc";
import {
  createMainWindow,
  setupWindowListener,
  showMainWindow,
} from "./windows";
import { setupAutoUpdater } from "./update";
import { getCloudManager } from "./cloud";
import { setupAppMenu } from "./menu";
import { setupTray } from "./tray";
import { updateFullscreenWatcher } from "./fullscreen";
import { applyOpenAtLogin, isAutostart } from "./autostart";
import { getStateManager } from "./state";

// Without a taskbar button, starting Clippy again is the way to bring it to
// the front. It must not open a second character.
const isFirstInstance = shouldQuit || app.requestSingleInstanceLock();

if (!isFirstInstance) {
  app.quit();
}

app.on("second-instance", (_event, argv) => {
  showMainWindow({ openChat: !isAutostart(argv) });
});

// The bubble has to stay above the character. Wayland, the default since
// Electron 38, does not let apps place their windows.
if (process.platform === "linux") {
  app.commandLine.appendSwitch("ozone-platform", "x11");
}

// The small windows are drawn just as well without graphics acceleration, and
// Clippy needs about a third less memory
app.disableHardwareAcceleration();

// Two helper processes less. There is little left for them to do: nothing is
// drawn by the graphics card, and the providers are asked by the main process.
if (process.platform === "win32") {
  app.commandLine.appendSwitch("in-process-gpu");
  app.commandLine.appendSwitch("enable-features", "NetworkServiceInProcess2");
}

async function onReady() {
  // Squirrel starts the app during an update only to adjust the shortcuts. It
  // must not show a second character meanwhile.
  if (shouldQuit || !isFirstInstance) {
    return;
  }

  console.info(`Welcome to Clippy v${app.getVersion()}`);

  // The settings depend on which keys there are
  await getCloudManager().loadApiKeys();

  setupAutoUpdater();
  setupAppMenu();
  setupIpcListeners();
  setupWindowListener();
  await createMainWindow();
  await setupTray();
  updateFullscreenWatcher();

  // Keep the login item in line with the setting, also after an update
  applyOpenAtLogin(!!getStateManager().store.get("settings").openAtLogin);
}

app.on("ready", onReady);

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
