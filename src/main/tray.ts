import {
  app,
  BaseWindow,
  Menu,
  nativeImage,
  NativeImage,
  screen,
  Tray,
} from "electron";

import iconPng from "../../assets/icon.png";
import { onFullscreenChange } from "./fullscreen";
import { getLogger } from "./logger";
import { getTrayMenu } from "./menu";
import {
  hasTrayHelper,
  sendBehindOthers,
  startTrayHelper,
  stopTrayHelper,
} from "./tray-helper";
import { keepTrayIconVisible } from "./tray-visibility";
import { allowOthersInFront, isAway, showMainWindow } from "./windows";

let tray: Tray | undefined;
let menuAnchor: BaseWindow | undefined;

/**
 * Show an icon in the notification area next to the clock, in the menu bar on
 * macOS. A click brings Clippy to the front and opens the chat. If it already
 * is in front of other windows, it goes behind them (only on Windows). A
 * right-click opens the menu. On Linux both open the menu, it knows no other
 * clicks.
 */
export async function setupTray() {
  if (tray || hasTrayHelper()) {
    return;
  }

  // On Windows the helper shows it, so it keeps its place after updates
  const helper = await startTrayHelper({
    onClick: onHelperClick,
    onMenu: popupTrayMenu,
    onFullscreen: onFullscreenChange,
    onLost: () => {
      onFullscreenChange(false);
      setupOwnTray();
    },
  });

  if (helper) {
    app.on("will-quit", stopTrayHelper);
    getLogger().info("Tray: icon created");
    keepTrayIconVisible(helper);
  } else {
    await setupOwnTray();
  }
}

/**
 * The icon of Electron: on macOS and Linux, and on Windows if there is no
 * helper
 */
async function setupOwnTray() {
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
    keepTrayIconVisible(process.execPath);
  } catch (error) {
    tray = undefined;
    getLogger().error("Tray: could not create the icon", error);
  }
}

/**
 * Clippy is not hidden: where no window is, it can still be seen
 */
function onHelperClick(canGoBehind: boolean) {
  if (canGoBehind && !isAway()) {
    allowOthersInFront();
    sendBehindOthers();
  } else {
    showMainWindow({ openChat: true });
  }
}

/**
 * The menu for the icon of the helper. A menu needs a window that has the
 * focus, or it would stay open after a click somewhere else.
 */
function popupTrayMenu() {
  menuAnchor?.destroy();

  const anchor = new BaseWindow({
    ...screen.getCursorScreenPoint(),
    width: 1,
    height: 1,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
  });

  menuAnchor = anchor;
  anchor.show();
  anchor.focus();
  getTrayMenu().popup({
    window: anchor,
    x: 0,
    y: 0,
    // The chosen command comes first
    callback: () =>
      setImmediate(() => {
        if (!anchor.isDestroyed()) {
          anchor.destroy();
        }
      }),
  });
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
  return (
    hasTrayHelper() ||
    (process.platform !== "linux" && !!tray && !tray.isDestroyed())
  );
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
