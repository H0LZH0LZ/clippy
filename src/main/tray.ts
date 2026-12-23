import { app, Menu, nativeImage, NativeImage, Tray } from "electron";

import iconPng from "../../assets/icon.png";
import { getLogger } from "./logger";
import { getTrayMenu } from "./menu";
import { keepTrayIconVisible } from "./tray-visibility";
import { showMainWindow } from "./windows";

let tray: Tray | undefined;

/**
 * Show an icon in the notification area next to the clock, in the menu bar on
 * macOS. A click brings Clippy to the front and opens the chat, a right-click
 * opens the menu. On Linux both open the menu, it knows no other clicks.
 */
export async function setupTray() {
  if (tray) {
    return;
  }

  try {
    tray = new Tray(await getIcon());
    tray.setToolTip("Clippy");

    if (process.platform === "linux") {
      refreshTray();
    } else {
      tray.on("click", () => showMainWindow({ openChat: true }));
      // Built for each click, because it shows the current settings
      tray.on("right-click", () => tray?.popUpContextMenu(getTrayMenu()));
    }

    // Otherwise a dead icon stays until the mouse moves over it
    app.on("will-quit", () => {
      tray?.destroy();
      tray = undefined;
    });

    getLogger().info("Tray: icon created");
    keepTrayIconVisible();
  } catch (error) {
    tray = undefined;
    getLogger().error("Tray: could not create the icon", error);
  }
}

/**
 * On Linux the menu is attached once and has to be replaced when the settings
 * it shows have changed.
 */
export function refreshTray() {
  if (process.platform === "linux" && tray && !tray.isDestroyed()) {
    const menu: Menu = getTrayMenu();

    tray.setContextMenu(menu);
  }
}

/**
 * Whether the menu can surely be reached next to the clock. If not, the
 * character keeps its own menu, or there would be no way to quit. Some Linux
 * desktops do not show such icons and do not tell.
 */
export function hasTray(): boolean {
  return process.platform !== "linux" && !!tray && !tray.isDestroyed();
}

async function getIcon(): Promise<NativeImage> {
  if (process.platform === "win32") {
    // The icon of the app itself
    return app.getFileIcon(process.execPath, { size: "normal" });
  }

  const original = nativeImage.createFromDataURL(iconPng);
  const size = process.platform === "darwin" ? 18 : 24;
  const icon = nativeImage.createEmpty();

  // The second one is for displays with a high resolution
  for (const scaleFactor of [1, 2]) {
    const pixels = size * scaleFactor;

    icon.addRepresentation({
      scaleFactor,
      width: pixels,
      height: pixels,
      buffer: original
        .resize({ width: pixels, height: pixels, quality: "best" })
        .toPNG(),
    });
  }

  return icon;
}
