import { BrowserWindow, shell, screen, app } from "electron";
import contextMenu from "electron-context-menu";
import { getLogger } from "./logger";

import path from "path";
import { getStateManager } from "./state";
import { getDebugManager } from "./debug";
import { popupAppMenu } from "./menu";
import { IpcMessages } from "../ipc-messages";
import { TranslationKey, translate } from "../i18n";
import type { ClippyEvent } from "../clippy-events";

let mainWindow: BrowserWindow | undefined;

/**
 * Get the main window
 *
 * @returns The main window
 */
export function getMainWindow(): BrowserWindow | undefined {
  return mainWindow;
}

/**
 * Create the main window
 *
 * @returns The main window
 */
export async function createMainWindow() {
  getLogger().info("Creating main window");

  if (mainWindow && !mainWindow.isDestroyed()) {
    getLogger().info("Main window already exists, skipping creation");
    return;
  }

  const settings = getStateManager().store.get("settings");

  mainWindow = new BrowserWindow({
    width: 125,
    height: 100,
    transparent: true,
    hasShadow: false,
    frame: false,
    titleBarStyle: "hidden",
    acceptFirstMouse: true,
    backgroundMaterial: "none",
    resizable: false,
    maximizable: false,
    // Not in the taskbar. A minimized window could not be brought back then.
    skipTaskbar: true,
    minimizable: false,
    roundedCorners: false,
    thickFrame: false,
    title: "Clippy",
    alwaysOnTop: settings.clippyAlwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  setupDocking(mainWindow);
  setupChatWindowCompanion(mainWindow);

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  mainWindow.on("system-context-menu", (event) => {
    event.preventDefault();
    popupAppMenu();
  });

  mainWindow.webContents.on("context-menu", (event) => {
    event.preventDefault();
    popupAppMenu();
  });
}

// Gap between the character and the edges of the usable screen area
const DOCK_MARGIN = 16;

/**
 * Where the main window sits when docked: the bottom right corner of the
 * primary display, above the taskbar.
 */
function getDockPosition(window: BrowserWindow): { x: number; y: number } {
  const { workArea } = screen.getPrimaryDisplay();
  const [width, height] = window.getSize();

  return {
    x: workArea.x + workArea.width - width - DOCK_MARGIN,
    y: workArea.y + workArea.height - height - DOCK_MARGIN,
  };
}

/**
 * Move the main window to the bottom right corner.
 */
export function dockMainWindow() {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return;
  }

  const { x, y } = getDockPosition(window);
  const [currentX, currentY] = window.getPosition();

  if (currentX !== x || currentY !== y) {
    window.setPosition(x, y);
  }

  repositionChatWindow();
}

/**
 * Move the speech bubble back next to the character, if it is showing.
 */
function repositionChatWindow() {
  const window = getMainWindow();
  const chatWindow = getChatWindow();

  if (!window || !chatWindow || !chatWindow.isVisible()) {
    return;
  }

  const [width, height] = chatWindow.getSize();
  const position = getPopoverWindowPosition(window, { width, height });

  chatWindow.setPosition(position.x, position.y);
}

/**
 * The character starts in the bottom right corner on every launch and goes
 * back there whenever the screen layout changes (resolution, scaling,
 * taskbar, monitors). In between it stays wherever the user drags it,
 * unless the corner is locked in the settings.
 */
function setupDocking(window: BrowserWindow) {
  dockMainWindow();

  // "moved" fires once after a drag has finished (Windows and macOS)
  window.on("moved", () => {
    if (getStateManager().store.get("settings").lockBottomRight) {
      dockMainWindow();
    } else {
      repositionChatWindow();
    }
  });

  screen.on("display-metrics-changed", dockMainWindow);
  screen.on("display-added", dockMainWindow);
  screen.on("display-removed", dockMainWindow);

  window.on("closed", () => {
    screen.off("display-metrics-changed", dockMainWindow);
    screen.off("display-added", dockMainWindow);
    screen.off("display-removed", dockMainWindow);
  });
}

/**
 * On Windows the speech bubble is not a child of the main window (see
 * setupWindowOpenHandler), so it has to be minimized and closed along with it.
 */
function setupChatWindowCompanion(window: BrowserWindow) {
  if (process.platform !== "win32") {
    return;
  }

  let wasChatVisible = false;

  window.on("minimize", () => {
    const chatWindow = getChatWindow();

    wasChatVisible = !!chatWindow?.isVisible();
    chatWindow?.hide();
  });

  window.on("restore", () => {
    if (wasChatVisible) {
      getChatWindow()?.showInactive();
      repositionChatWindow();
    }

    wasChatVisible = false;
  });

  window.on("closed", () => getChatWindow()?.destroy());
}

export function setupWindowListener() {
  app.on(
    "browser-window-created",
    (_event: Electron.Event, browserWindow: BrowserWindow) => {
      // The main window is announced before createMainWindow() has stored it
      const isMainWindow = !mainWindow || mainWindow.isDestroyed();

      getLogger().info(`Creating window (${isMainWindow ? "main" : "child"})`);

      setupWindowOpenHandler(browserWindow);
      setupNavigationHandler(browserWindow);

      if (!isMainWindow) {
        contextMenu({
          window: browserWindow,
          labels: getContextMenuLabels(),
        });
      }

      if (getDebugManager().store.get("openDevToolsOnStart")) {
        browserWindow.webContents.openDevTools({ mode: "detach" });
      }

      browserWindow.webContents.on("did-finish-load", () => {
        setFontSize(getStateManager().store.get("settings").defaultFontSize, [
          browserWindow,
        ]);
        setFont(getStateManager().store.get("settings").defaultFont, [
          browserWindow,
        ]);
      });
    },
  );
}

/**
 * Texts of the right-click menu in text fields. Read each time the menu
 * opens, so they follow the language chosen in the settings.
 */
function getContextMenuLabels() {
  const t = (key: TranslationKey) =>
    translate(getStateManager().store.get("settings").language, key);

  return {
    get cut() {
      return t("menu.cut");
    },
    get copy() {
      return t("menu.copy");
    },
    get paste() {
      return t("menu.paste");
    },
    get selectAll() {
      return t("menu.selectAll");
    },
    get copyLink() {
      return t("menu.copyLink");
    },
    get copyImage() {
      return t("menu.copyImage");
    },
    get searchWithGoogle() {
      return t("menu.searchWithGoogle");
    },
    get learnSpelling() {
      return t("menu.learnSpelling");
    },
    get inspect() {
      return t("menu.inspect");
    },
  };
}

/**
 * Setup the window open handler
 *
 * @param browserWindow The browser window
 */
export function setupWindowOpenHandler(browserWindow: BrowserWindow) {
  browserWindow.webContents.setWindowOpenHandler(({ url, features }) => {
    if (url.startsWith("http")) {
      shell.openExternal(url);

      return { action: "deny" };
    }

    getLogger().info(`window.open() called with features: ${features}`);

    const width = parseInt(features.match(/width=(\d+)/)?.[1] || "400", 10);
    const height = parseInt(features.match(/height=(\d+)/)?.[1] || "600", 10);
    const shouldPositionNextToParent = features.includes(
      "positionNextToParent",
    );
    const newWindowPosition = shouldPositionNextToParent
      ? getPopoverWindowPosition(browserWindow, { width, height })
      : undefined;

    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        // The chat is drawn as a speech bubble on a see-through window
        frame: false,
        transparent: true,
        backgroundColor: "#00000000",
        hasShadow: false,
        thickFrame: false,
        resizable: false,
        maximizable: false,
        x: newWindowPosition?.x,
        y: newWindowPosition?.y,
        roundedCorners: false,
        alwaysOnTop: getStateManager().store.get("settings").chatAlwaysOnTop,
        // Windows keeps a child and its parent in the same "always on top"
        // state: switching it off for the bubble also switched it off for the
        // character. Without a parent both settings work independently.
        ...(process.platform === "win32"
          ? { skipTaskbar: true, minimizable: false }
          : { parent: browserWindow }),
      },
    };
  });
}

function setupNavigationHandler(browserWindow: BrowserWindow) {
  browserWindow.webContents.on("will-navigate", (event, url) => {
    event.preventDefault();

    if (url.startsWith("http")) {
      shell.openExternal(url);
    }
  });
}

/**
 * Get the position of the speech bubble relative to the character window
 *
 * @param browserWindow The browser window
 * @param size The size of the new window
 * @returns The new window position
 */
export function getPopoverWindowPosition(
  browserWindow: BrowserWindow,
  size: { width: number; height: number },
): { x: number; y: number } {
  const parentBounds = browserWindow.getBounds();
  const { width, height } = size;
  // How far the bubble's tail overlaps the top of the character window
  const OVERLAP = 8;

  const { workArea } = screen.getDisplayMatching(parentBounds);

  // The bubble sits above the character with the right edges aligned, so
  // that its tail points down at the character.
  let x = parentBounds.x + parentBounds.width - width;
  let y = parentBounds.y - height + OVERLAP;

  // Keep the bubble on the screen the character is on
  x = Math.min(x, workArea.x + workArea.width - width);
  x = Math.max(x, workArea.x);
  y = Math.min(y, workArea.y + workArea.height - height);
  y = Math.max(y, workArea.y);

  return { x, y };
}

/**
 * Get the chat window
 *
 * @returns The chat window
 */
export function getChatWindow(): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find(isChatWindow);
}

/**
 * Check if a window is a chat window
 *
 * @param window The window to check
 * @returns True if the window is a chat window
 */
function isChatWindow(window: BrowserWindow): boolean {
  return window.webContents.getTitle() === "Clippy Chat";
}

/**
 * Toggle the chat window
 */
export function toggleChatWindow() {
  const chatWindow = getChatWindow();

  if (!chatWindow) {
    return;
  }

  if (chatWindow.isVisible()) {
    chatWindow.hide();
  } else {
    showChatWindow();
  }
}

/**
 * Let the character react to something that happened in the main process
 */
export function sendClippyEvent(event: ClippyEvent) {
  const window = getMainWindow();

  if (window && !window.isDestroyed()) {
    window.webContents.send(IpcMessages.CLIPPY_EVENT, event);
  }
}

/**
 * Get the position of the mouse relative to the center of the character
 */
export function getCursorOffset(): { x: number; y: number } | null {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return null;
  }

  const bounds = window.getBounds();
  const cursor = screen.getCursorScreenPoint();

  return {
    x: cursor.x - (bounds.x + bounds.width / 2),
    y: cursor.y - (bounds.y + bounds.height / 2),
  };
}

/**
 * Bring the character to the front after a second start
 *
 * @param options.openChat Also open the speech bubble with the chat
 */
export function showMainWindow({ openChat }: { openChat: boolean }) {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return;
  }

  if (window.isMinimized()) {
    window.restore();
  }

  window.show();
  window.moveTop();
  window.focus();
  sendClippyEvent("attention");

  if (!openChat) {
    return;
  }

  if (getChatWindow()?.isVisible()) {
    showChatWindow();
  } else {
    // The renderer creates the bubble and keeps track of it being open
    window.webContents.send(IpcMessages.SET_BUBBLE_VIEW, "chat");
  }
}

/**
 * Show the chat window next to the character and give it the focus
 *
 * @returns The chat window, if there is one
 */
export function showChatWindow(): BrowserWindow | undefined {
  const mainWindow = getMainWindow();
  const chatWindow = getChatWindow();

  if (!mainWindow || !chatWindow) {
    return undefined;
  }

  const [width, height] = chatWindow.getSize();
  const position = getPopoverWindowPosition(mainWindow, { width, height });

  chatWindow.setPosition(position.x, position.y);
  chatWindow.show();
  chatWindow.focus();

  return chatWindow;
}

// The speech bubble grows with its content between these heights
export const CHAT_WINDOW_MIN_HEIGHT = 130;
export const CHAT_WINDOW_MAX_HEIGHT = 540;

/**
 * Resize the speech bubble to fit its content. The bubble keeps its bottom
 * edge next to the character and grows upwards.
 *
 * @param requestedHeight The height the content would like to have
 */
export function resizeChatWindow(requestedHeight: number) {
  const mainWindow = getMainWindow();
  const chatWindow = getChatWindow();

  if (!mainWindow || !chatWindow || !Number.isFinite(requestedHeight)) {
    return;
  }

  const { workArea } = screen.getDisplayMatching(mainWindow.getBounds());
  const maxHeight = Math.min(CHAT_WINDOW_MAX_HEIGHT, workArea.height);
  const height = Math.round(
    Math.max(CHAT_WINDOW_MIN_HEIGHT, Math.min(maxHeight, requestedHeight)),
  );
  const [width, currentHeight] = chatWindow.getSize();

  if (height === currentHeight) {
    return;
  }

  const position = getPopoverWindowPosition(mainWindow, { width, height });

  chatWindow.setBounds({ x: position.x, y: position.y, width, height });
}

/**
 * Minimize the chat window
 */
export function minimizeChatWindow() {
  return getChatWindow()?.minimize();
}

/**
 * Maximize the chat window
 */
export function maximizeChatWindow() {
  if (getChatWindow()?.isMaximized()) {
    return getChatWindow()?.unmaximize();
  }

  return getChatWindow()?.maximize();
}

/**
 * Set the font size for all windows
 *
 * @param fontSize The font size to set
 */
export function setFontSize(
  fontSize: number,
  windows: BrowserWindow[] = BrowserWindow.getAllWindows(),
) {
  windows.forEach((window) => {
    window.webContents.executeJavaScript(
      `document.documentElement.style.setProperty('--font-size', '${fontSize}px');`,
    );
  });
}

/**
 * Set the font for all windows
 *
 * @param font The font to set
 */
export function setFont(
  font: string,
  windows: BrowserWindow[] = BrowserWindow.getAllWindows(),
) {
  windows.forEach((window) => {
    window.webContents.executeJavaScript(
      `document.querySelector('.clippy').setAttribute('data-font', '${font}');`,
    );
  });
}
