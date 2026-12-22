import { app, Tray } from "electron";

import { getLogger } from "./logger";
import { getTrayMenu } from "./menu";
import { showMainWindow } from "./windows";

let tray: Tray | undefined;

/**
 * Show an icon in the notification area next to the clock. A click brings
 * Clippy to the front and opens the chat, a right-click opens the menu.
 */
export async function setupTray() {
  if (process.platform !== "win32" || tray) {
    return;
  }

  try {
    // The icon of the app itself
    const icon = await app.getFileIcon(process.execPath, { size: "normal" });

    tray = new Tray(icon);
    tray.setToolTip("Clippy");

    tray.on("click", () => showMainWindow({ openChat: true }));
    // Built for each click, because it shows the current settings
    tray.on("right-click", () => tray?.popUpContextMenu(getTrayMenu()));

    // Otherwise a dead icon stays until the mouse moves over it
    app.on("will-quit", () => {
      tray?.destroy();
      tray = undefined;
    });
  } catch (error) {
    tray = undefined;
    getLogger().error("Tray: could not create the icon", error);
  }
}

/**
 * Whether the menu can be reached next to the clock. If not, the character
 * keeps its own menu, or there would be no way to quit.
 */
export function hasTray(): boolean {
  return !!tray && !tray.isDestroyed();
}
