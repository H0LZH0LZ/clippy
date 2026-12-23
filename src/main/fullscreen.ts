import { ChildProcess, spawn } from "child_process";
import fs from "fs";
import path from "path";

import { getLogger } from "./logger";
import { getStateManager } from "./state";
import {
  getMainWindow,
  hideForFullscreen,
  showAfterFullscreen,
} from "./windows";

/**
 * Hides Clippy while another program fills the whole screen it is on, like the
 * taskbar does. Electron cannot see the windows of other programs, so a tiny
 * program looks once a second: src/native/fullscreen.cs. It only runs while
 * the setting is on and ends together with the app.
 */
const HELPER = path.join(process.resourcesPath || "", "fullscreen.exe");

let watcher: ChildProcess | undefined;

/**
 * Start or stop watching, depending on the setting
 */
export function updateFullscreenWatcher() {
  const isWanted =
    process.platform === "win32" &&
    // Only the packaged app has it
    fs.existsSync(HELPER) &&
    !!getStateManager().store.get("settings").hideOnFullscreen;

  if (isWanted && !watcher) {
    start();
  } else if (!isWanted && watcher) {
    const old = watcher;

    watcher = undefined;
    old.kill();
    showAfterFullscreen();
  }
}

function start() {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return;
  }

  const handle = window.getNativeWindowHandle().readBigUInt64LE().toString();
  const child = spawn(HELPER, [handle, `${process.pid}`], {
    windowsHide: true,
    stdio: ["ignore", "pipe", "ignore"],
  });

  watcher = child;
  child.stdout.on("data", (data: Buffer) => {
    const state = data.toString().trim().split(/\s+/).pop();

    // What a stopped one still says does not count
    if (child !== watcher) {
      return;
    }

    if (state === "1") {
      hideForFullscreen();
    } else if (state === "0") {
      showAfterFullscreen();
    }
  });
  child.on("error", (error) =>
    getLogger().warn("Fullscreen: could not start watching", error),
  );
  child.on("exit", (code) => {
    if (child === watcher) {
      watcher = undefined;
      showAfterFullscreen();
      getLogger().warn(`Fullscreen: watching ended with code ${code}`);
    }
  });
  getLogger().info("Fullscreen: watching");
}
