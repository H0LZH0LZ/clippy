import { ChildProcess, spawn } from "child_process";
import fs from "fs";
import path from "path";

import { getLogger } from "./logger";
import { getMainWindow } from "./windows";

/**
 * The connection to src/native/tray.cs, a tiny program for Windows. It shows
 * the icon next to the clock and tells when another program is full screen.
 */
const FILE_NAME = "ClippyTray.exe";
const COPY_ATTEMPTS = 10;
const COPY_ATTEMPT_DELAY = 200;
const START_TIMEOUT = 10 * 1000;

type Listener = {
  // Whether Clippy is in front of other windows that would cover it
  onClick: (canGoBehind: boolean) => void;
  onMenu: () => void;
  onFullscreen: (isFullscreen: boolean) => void;
  // It has ended although Clippy still needs it
  onLost: () => void;
};

let helper: ChildProcess | undefined;

/**
 * Start it and wait until it shows the icon
 *
 * @returns The path it runs from, undefined if there is none or it failed
 */
export async function startTrayHelper(
  listener: Listener,
): Promise<string | undefined> {
  const window = getMainWindow();
  const file = await install();

  if (!file || !window || window.isDestroyed()) {
    return undefined;
  }

  const handle = window.getNativeWindowHandle().readBigUInt64LE().toString();
  const child = spawn(file, [handle, `${process.pid}`], {
    windowsHide: true,
    stdio: ["pipe", "pipe", "ignore"],
  });

  return new Promise((resolve) => {
    let rest = "";
    // A virus scanner might hold it up. Clippy then shows the icon itself.
    const timeout = setTimeout(() => {
      getLogger().warn("Tray: the helper does not answer");
      child.kill();
    }, START_TIMEOUT);

    child.stdout.on("data", (data: Buffer) => {
      const lines = (rest + data.toString()).split(/\r?\n/);

      rest = lines.pop() || "";

      for (const line of lines) {
        if (line === "ready") {
          clearTimeout(timeout);
          helper = child;
          resolve(file);
        } else if (line === "click 1" || line === "click 0") {
          listener.onClick(line === "click 1");
        } else if (line === "menu") {
          listener.onMenu();
        } else if (line === "full 1" || line === "full 0") {
          listener.onFullscreen(line === "full 1");
        }
      }
    });
    // Writing to a program that has just ended is no reason to crash
    child.stdin.on("error", () => undefined);
    child.on("error", (error) => {
      clearTimeout(timeout);
      getLogger().warn("Tray: could not start the helper", error);
      resolve(undefined);
    });
    child.on("exit", (code) => {
      clearTimeout(timeout);
      resolve(undefined);

      if (child === helper) {
        helper = undefined;
        getLogger().warn(`Tray: the helper ended with code ${code}`);
        listener.onLost();
      }
    });
  });
}

/**
 * It removes the icon and ends
 */
export function stopTrayHelper() {
  const old = helper;

  helper = undefined;
  old?.stdin?.end();
}

export function hasTrayHelper(): boolean {
  return !!helper;
}

/**
 * Move Clippy and its bubble behind the windows of all other programs
 */
export function sendBehindOthers() {
  helper?.stdin?.write("back\n");
}

export function watchFullscreen(isWanted: boolean) {
  if (!helper) {
    return;
  }

  helper.stdin?.write(`watch ${isWanted ? 1 : 0}\n`);
  getLogger().info(`Fullscreen: ${isWanted ? "watching" : "not watching"}`);
}

/**
 * Each version is installed into a folder of its own, but Windows recognizes
 * the icon by its path. So it runs from the folder above, which stays.
 */
async function install(): Promise<string | undefined> {
  const source = path.join(process.resourcesPath || "", FILE_NAME);

  // Only the packaged app has it
  if (process.platform !== "win32" || !fs.existsSync(source)) {
    return undefined;
  }

  const folder = path.resolve(path.dirname(process.execPath), "..");

  // Not installed, just unpacked
  if (!fs.existsSync(path.join(folder, "Update.exe"))) {
    return source;
  }

  const target = path.join(folder, FILE_NAME);

  for (let attempt = 0; attempt < COPY_ATTEMPTS; attempt++) {
    try {
      if (!isSame(source, target)) {
        fs.copyFileSync(source, target);
      }

      return target;
    } catch {
      // The one of the version before may need a moment to end
      await new Promise((resolve) => setTimeout(resolve, COPY_ATTEMPT_DELAY));
    }
  }

  getLogger().warn("Tray: could not replace the helper");

  return fs.existsSync(target) ? target : source;
}

function isSame(source: string, target: string): boolean {
  return (
    fs.existsSync(target) &&
    fs.readFileSync(source).equals(fs.readFileSync(target))
  );
}
