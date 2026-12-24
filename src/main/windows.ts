import { BrowserWindow, Rectangle, shell, screen, app } from "electron";
import { setupContextMenu } from "./context-menu";
import { getLogger } from "./logger";

import path from "path";
import { getStateManager } from "./state";
import {
  CHAT_WINDOW_MIN_HEIGHT,
  CLIPPY_ZOOM_LEVELS,
  getClippyZoom,
} from "../sharedState";
import { getDebugManager } from "./debug";
import { popupAppMenu } from "./menu";
import { hasTray } from "./tray";
import { IpcMessages } from "../ipc-messages";
import { ClippyEvent, GOOD_BYE_TIME } from "../clippy-events";

let mainWindow: BrowserWindow | undefined;
let chatWindow: BrowserWindow | undefined;

// The size the speech bubble should have. With a display scaling like 125% a
// window reports a rounded size and grows by a pixel whenever it is moved with
// that, so the wanted size is remembered and set each time.
let chatWindowSize = { width: 380, height: 540 };

// Where the main window belongs, see getPlace()
let place: Rectangle | undefined;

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
    ...getMainWindowSize(),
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

  // The browser's own zoom would only scale the content and cut it off
  mainWindow.webContents.on("zoom-changed", (_event, direction) =>
    stepClippyZoom(direction === "in" ? 1 : -1),
  );

  mainWindow.on("system-context-menu", (event) => {
    event.preventDefault();
    openCharacterMenu();
  });

  mainWindow.webContents.on("context-menu", (event) => {
    event.preventDefault();
    openCharacterMenu();
  });
}

/**
 * The menu is next to the clock. The character only has it where there is no
 * such icon.
 */
function openCharacterMenu() {
  if (!hasTray()) {
    popupAppMenu();
  }
}

// Size of the window around the character at its original size
const MAIN_WINDOW_WIDTH = 125;
const MAIN_WINDOW_HEIGHT = 100;

function getCurrentZoom(): number {
  return getClippyZoom(getStateManager().store.get("settings"));
}

function getMainWindowSize(): { width: number; height: number } {
  const zoom = getCurrentZoom();

  return {
    width: Math.ceil(MAIN_WINDOW_WIDTH * zoom),
    height: Math.ceil(MAIN_WINDOW_HEIGHT * zoom),
  };
}

/**
 * Make the character one step bigger or smaller
 */
export function stepClippyZoom(direction: 1 | -1) {
  const zoom = getCurrentZoom();
  const next =
    direction === 1
      ? CLIPPY_ZOOM_LEVELS.find((level) => level > zoom + 0.01)
      : [...CLIPPY_ZOOM_LEVELS].reverse().find((level) => level < zoom - 0.01);

  if (next) {
    getStateManager().store.set("settings.clippyZoom", next);
  }
}

export function resetClippyZoom() {
  getStateManager().store.set("settings.clippyZoom", 1);
}

const SETTLE_DELAY = 120;
let settleTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * When the size changes quickly, like while dragging the slider, the page can
 * miss the last change and stays at the size before. The character would then
 * be cut off, so the window is resized once more until both agree.
 */
async function settleMainWindow(attempts = 5) {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return;
  }

  const bounds = window.getBounds();
  const page: { width: number; height: number } =
    await window.webContents.executeJavaScript(
      "({ width: innerWidth, height: innerHeight })",
    );

  if (
    window.isDestroyed() ||
    attempts === 0 ||
    (Math.abs(page.width - bounds.width) <= 1 &&
      Math.abs(page.height - bounds.height) <= 1)
  ) {
    return;
  }

  const target = getPlace(window);

  window.setBounds({
    ...target,
    width: target.width + 4,
    height: target.height + 4,
  });

  settleTimer = setTimeout(() => {
    if (!window.isDestroyed()) {
      window.setBounds(getPlace(window));
      settleTimer = setTimeout(
        () => settleMainWindow(attempts - 1),
        SETTLE_DELAY,
      );
    }
  }, SETTLE_DELAY);
}

/**
 * Where the main window belongs. Its own bounds are not reliable for that: they
 * are rounded with a display scaling like 125%, and settleMainWindow() makes it
 * larger for a moment. Working with them would move the character a bit
 * further with every new size.
 */
function getPlace(window: BrowserWindow): Rectangle {
  const bounds = window.getBounds();

  if (!place) {
    place = bounds;
  } else if (
    Math.abs(bounds.x - place.x) > 1 ||
    Math.abs(bounds.y - place.y) > 1
  ) {
    // Dragged somewhere else by the user
    place = { ...place, x: bounds.x, y: bounds.y };
  }

  return place;
}

/**
 * Show the character in the size from the settings. The window grows along,
 * or the character would be cut off. Its bottom right corner stays in place.
 */
export function applyClippyZoom() {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return;
  }

  const old = getPlace(window);
  const { width, height } = getMainWindowSize();

  const { workArea } = screen.getDisplayMatching(old);
  const position = getStateManager().store.get("settings").lockBottomRight
    ? getDockPosition()
    : {
        x: Math.max(workArea.x, old.x + old.width - width),
        y: Math.max(workArea.y, old.y + old.height - height),
      };

  place = { ...position, width, height };
  window.setBounds(place);
  repositionChatWindow();

  window.webContents.executeJavaScript(
    `document.querySelector('.clippy').style.zoom = '${getCurrentZoom()}';`,
  );

  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => settleMainWindow(), SETTLE_DELAY);
}

// Gap between the character and the edges of the usable screen area
const DOCK_MARGIN = 16;
// The speech bubble reaches further to the right than the character. When
// docked, its outline ends 5 pixels from the edge of the screen: 1 here and 4
// inside of its window.
const BUBBLE_OVERHANG = DOCK_MARGIN - 1;
// Distance of the head from the right edge of the character
const HEAD_RIGHT = 62;

/**
 * Where the main window sits when docked: the bottom right corner of the
 * primary display, above the taskbar.
 */
function getDockPosition(): { x: number; y: number } {
  const { workArea } = screen.getPrimaryDisplay();
  const { width, height } = getMainWindowSize();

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

  const { x, y } = getDockPosition();
  const [currentX, currentY] = window.getPosition();

  place = { x, y, ...getMainWindowSize() };

  if (currentX !== x || currentY !== y) {
    window.setBounds(place);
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

  placeChatWindow(window, chatWindow);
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

      // Clicked where no other window covers it. It also gets the focus when
      // the menu closes, but that is no reason to come to the front.
      browserWindow.on("focus", () => {
        const { x, y, width, height } = browserWindow.getBounds();
        const cursor = screen.getCursorScreenPoint();

        if (
          cursor.x >= x &&
          cursor.x < x + width &&
          cursor.y >= y &&
          cursor.y < y + height
        ) {
          returnToFront();
        }
      });

      getLogger().info(`Creating window (${isMainWindow ? "main" : "child"})`);

      setupWindowOpenHandler(browserWindow);
      setupNavigationHandler(browserWindow);

      if (!isMainWindow) {
        // The bubble is the only window that is opened. It is needed right away:
        // its size is asked for before it even has a title.
        chatWindow = browserWindow;
        setupContextMenu(browserWindow);
      }

      if (getDebugManager().store.get("openDevToolsOnStart")) {
        browserWindow.webContents.openDevTools({ mode: "detach" });
      }

      browserWindow.webContents.on("did-finish-load", () => {
        // Versions before used it and it is remembered
        browserWindow.webContents.setZoomFactor(1);

        if (browserWindow === getMainWindow()) {
          applyClippyZoom();
        }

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
    chatWindowSize = { width, height };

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
  const zoom = getCurrentZoom();
  // How far the bubble's tail overlaps the top of the character window
  const overlap = Math.round(8 * zoom);

  const { workArea } = screen.getDisplayMatching(parentBounds);

  // The bubble sits above the character with the right edges aligned, so
  // that its tail points down at the character. If the character is in the
  // upper half of the screen it hangs below it, and the tail points up.
  let x = parentBounds.x + parentBounds.width - width + BUBBLE_OVERHANG;
  let y = isBubbleBelow()
    ? parentBounds.y + parentBounds.height - overlap
    : parentBounds.y - height + overlap;

  // Keep the bubble on the screen the character is on
  x = Math.min(x, workArea.x + workArea.width - width);
  x = Math.max(x, workArea.x);
  y = Math.min(y, workArea.y + workArea.height - height);
  y = Math.max(y, workArea.y);

  return { x, y };
}

/**
 * Whether the speech bubble opens downwards: there is more room below the
 * character than above it
 */
export function isBubbleBelow(): boolean {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return false;
  }

  const bounds = window.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);

  return (
    bounds.y - workArea.y <
    workArea.y + workArea.height - bounds.y - bounds.height
  );
}

// Even with the character in the middle of a small screen
const MIN_BUBBLE_ROOM = 220;

/**
 * How tall the speech bubble can be on its side of the character without
 * covering it or leaving the screen
 */
function getBubbleRoom(): number {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return CHAT_WINDOW_MAX_HEIGHT;
  }

  const bounds = window.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);
  const overlap = Math.round(8 * getCurrentZoom());
  const room = isBubbleBelow()
    ? workArea.y + workArea.height - bounds.y - bounds.height
    : bounds.y - workArea.y;

  return Math.max(MIN_BUBBLE_ROOM, room + overlap);
}

/**
 * Where the tail of the speech bubble has to end to point at the head,
 * measured from the right edge of its window.
 */
export function getBubbleTail(): number {
  const window = getMainWindow();

  if (!window || window.isDestroyed()) {
    return HEAD_RIGHT + BUBBLE_OVERHANG;
  }

  const bounds = window.getBounds();
  const head = bounds.x + bounds.width - HEAD_RIGHT * getCurrentZoom();
  const { x } = getPopoverWindowPosition(window, chatWindowSize);

  return Math.round(x + chatWindowSize.width - head);
}

/**
 * Put the speech bubble in its size next to the character
 */
function placeChatWindow(window: BrowserWindow, chatWindow: BrowserWindow) {
  // The character may have been moved to where there is less room
  const size = {
    ...chatWindowSize,
    height: Math.min(chatWindowSize.height, getBubbleRoom()),
  };

  chatWindow.setBounds({
    ...getPopoverWindowPosition(window, size),
    ...size,
  });
  window.webContents.send(IpcMessages.BUBBLE_TAIL, getBubbleTail());
  window.webContents.send(IpcMessages.BUBBLE_BELOW, isBubbleBelow());
}

/**
 * Get the chat window
 *
 * @returns The chat window
 */
export function getChatWindow(): BrowserWindow | undefined {
  return chatWindow?.isDestroyed() ? undefined : chatWindow;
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

// The windows that were hidden and are shown again together
let hiddenWindows: BrowserWindow[] = [];
// By the user, so the end of a full screen does not bring them back
let isMinimized = false;
let goodByeTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * The bubble makes room at once, the character says goodbye first
 */
function hideWithGoodBye() {
  const windows = getOpenWindows().filter((window) => window.isVisible());

  if (windows.length > 0) {
    hiddenWindows = windows;
    getChatWindow()?.hide();
    sendClippyEvent("goodBye");
    clearTimeout(goodByeTimer);
    goodByeTimer = setTimeout(() => {
      const window = getMainWindow();

      if (window && !window.isDestroyed()) {
        window.hide();
      }
    }, GOOD_BYE_TIME);
  }
}

export function hideForFullscreen() {
  if (!isMinimized) {
    hideWithGoodBye();
  }
}

export function showAfterFullscreen() {
  if (!isMinimized) {
    showHiddenWindows();
  }
}

/**
 * Hide Clippy until it is asked for again
 */
export function minimizeClippy() {
  // Already gone or on its way because of a full screen
  if (hiddenWindows.length === 0) {
    hideWithGoodBye();
  }

  isMinimized = true;
}

/**
 * Show again what was hidden, for whatever reason
 *
 * @returns Whether something was hidden
 */
export function showHiddenWindows(): boolean {
  const windows = hiddenWindows;

  isMinimized = false;

  if (windows.length === 0) {
    return false;
  }

  hiddenWindows = [];
  // It may still be saying goodbye
  clearTimeout(goodByeTimer);
  sendClippyEvent("appear");
  windows
    .filter((window) => !window.isDestroyed() && !window.isVisible())
    // The focus stays where the user is working
    .forEach((window) => window.showInactive());

  return true;
}

/**
 * Hidden or just saying goodbye
 */
export function isAway(): boolean {
  return hiddenWindows.length > 0;
}

function getOpenWindows(): BrowserWindow[] {
  return [getChatWindow(), getMainWindow()].filter(
    (window): window is BrowserWindow => !!window && !window.isDestroyed(),
  );
}

// Behind the windows of other programs, although it may belong on top of them
let isBehind = false;

export function isBehindOthers(): boolean {
  return isBehind;
}

/**
 * Let other windows cover Clippy. Electron cannot move a window behind others,
 * that is up to the helper.
 */
export function allowOthersInFront() {
  isBehind = true;
  getOpenWindows().forEach((window) => window.setAlwaysOnTop(false));
}

/**
 * Back in front of the others, and staying there if the settings say so
 *
 * @returns Whether it was behind them
 */
export function returnToFront(): boolean {
  if (!isBehind) {
    return false;
  }

  const { clippyAlwaysOnTop, chatAlwaysOnTop } =
    getStateManager().store.get("settings");

  isBehind = false;
  getOpenWindows().forEach((window) => {
    window.setAlwaysOnTop(
      !!(window === getMainWindow() ? clippyAlwaysOnTop : chatAlwaysOnTop),
    );
    window.moveTop();
  });

  return true;
}

/**
 * Put a window in front of the windows of other programs. Windows may refuse
 * to focus it while another program is active, but it can always be put on top
 * for a moment.
 */
function bringToFront(window: BrowserWindow) {
  window.show();

  if (!window.isAlwaysOnTop()) {
    window.setAlwaysOnTop(true);
    window.setAlwaysOnTop(false);
  }

  window.focus();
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

  // Asked for by the user, also while another program fills the screen
  showHiddenWindows();
  returnToFront();
  bringToFront(window);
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

  placeChatWindow(mainWindow, chatWindow);
  bringToFront(chatWindow);

  return chatWindow;
}

// The speech bubble grows with its content between these heights
export const CHAT_WINDOW_MAX_HEIGHT = 540;

/**
 * Resize the speech bubble to fit its content. The bubble keeps the edge
 * next to the character and grows away from it: upwards, or downwards if it
 * is below the character.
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
  const maxHeight = Math.min(
    CHAT_WINDOW_MAX_HEIGHT,
    workArea.height,
    getBubbleRoom(),
  );
  const height = Math.round(
    Math.max(CHAT_WINDOW_MIN_HEIGHT, Math.min(maxHeight, requestedHeight)),
  );

  if (height === chatWindowSize.height) {
    return;
  }

  chatWindowSize = { ...chatWindowSize, height };
  placeChatWindow(mainWindow, chatWindow);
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
