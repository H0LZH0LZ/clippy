import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  MenuItem,
  MenuItemConstructorOptions,
  shell,
} from "electron";
import { getLogger } from "./logger";
import { FileTransport } from "electron-log";
import { getStateManager } from "./state";
import { CLIPPY_ZOOM_LEVELS, getClippyZoom } from "../sharedState";

import type { BubbleView } from "../renderer/contexts/BubbleViewContext";
import {
  getChatWindow,
  getMainWindow,
  minimizeClippy,
  resetClippyZoom,
  returnToFront,
  sendClippyEvent,
  showHiddenWindows,
  showMainWindow,
  stepClippyZoom,
} from "./windows";
import { GOOD_BYE_TIME } from "../clippy-events";
import { IpcMessages } from "../ipc-messages";
import { checkForUpdates } from "./update";
import { LANGUAGES, Language, TranslationKey, translate } from "../i18n";
import {
  closeInspector,
  getIsInspectorEnabled,
  openInspector,
} from "./debugger";

/**
 * Translate a menu text into the language chosen in the settings
 */
function t(key: TranslationKey, values?: Record<string, string>) {
  return translate(
    getStateManager().store.get("settings").language,
    key,
    values,
  );
}

function getLanguageMenuItem(): MenuItemConstructorOptions {
  const current = getStateManager().store.get("settings").language || "en";

  return {
    label: t("menu.language"),
    submenu: (Object.keys(LANGUAGES) as Language[]).map((language) => ({
      label: LANGUAGES[language],
      type: "radio" as const,
      checked: current === language,
      click: () => {
        getStateManager().store.set("settings.language", language);
      },
    })),
  };
}

/**
 * Setup the application menu
 */
export function setupAppMenu() {
  Menu.setApplicationMenu(getMainAppMenu());
}

/**
 * Popup the application menu
 *
 * @param options {Electron.PopupOptions} Options for the popup
 */
export function popupAppMenu(options: Electron.PopupOptions = {}) {
  getMainAppMenu().popup(options);
}

/**
 * Setup the application menu
 */
export function getMainAppMenu(): Menu {
  const isMac = process.platform === "darwin";

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? ([{ role: "appMenu", id: "appMenu" }] as MenuItemConstructorOptions[])
      : []),
    {
      label: t("menu.file"),
      submenu: getFileMenu(),
    },
    isMac
      ? { role: "editMenu", label: t("menu.edit") }
      : { label: t("menu.edit"), submenu: getEditMenu() },
    { label: t("menu.view"), submenu: getViewMenu() },
    isMac
      ? { role: "windowMenu", id: "windowMenu", label: t("menu.window") }
      : {
          id: "windowMenu",
          label: t("menu.window"),
          // The windows can be neither minimized nor maximized
          submenu: [{ role: "close", label: t("menu.close") }],
        },
    { role: "help", label: t("menu.help"), submenu: getHelpMenu() },
  ];
  const menu = Menu.buildFromTemplate(template);

  // Insert app menu options
  if (isMac) {
    const appMenu = menu.getMenuItemById("appMenu");
    appMenu?.submenu?.insert(2, new MenuItem({ type: "separator" }));
    appMenu?.submenu?.insert(3, getSettingsMenuItem());
    appMenu?.submenu?.insert(
      4,
      new MenuItem({
        label: t("menu.checkForUpdates"),
        click: () => lookForUpdates(),
      }),
    );
    appMenu?.submenu?.insert(5, new MenuItem({ type: "separator" }));
  }

  // Insert window options
  const windowMenu = menu.getMenuItemById("windowMenu");
  windowMenu?.submenu?.append(new MenuItem({ type: "separator" }));
  getWindowOptions().forEach((option) =>
    windowMenu?.submenu?.append(new MenuItem(option)),
  );

  return menu;
}

/**
 * The menu of the icon next to the clock
 */
export function getTrayMenu(): Menu {
  return Menu.buildFromTemplate([
    {
      label: t("menu.showClippy"),
      click: () => showMainWindow({ openChat: true }),
    },
    { label: t("menu.minimizeClippy"), click: () => minimizeClippy() },
    { type: "separator" },
    {
      label: t("menu.newChat"),
      click: () => {
        getMainWindow()?.webContents.send(IpcMessages.CHAT_NEW_CHAT);
        openView("chat");
      },
    },
    { label: t("menu.chatHistory"), click: () => openView("chats") },
    {
      label: t("menu.settings"),
      click: () => openView("settings-general"),
    },
    { type: "separator" },
    getLanguageMenuItem(),
    getSizeMenuItem(),
    { label: t("menu.view"), submenu: getWindowOptions() },
    {
      label: t("menu.help"),
      submenu: [
        ...getHelpMenu(),
        { label: t("menu.toggleDevTools"), click: () => toggleDevTools() },
        { type: "separator" },
        {
          label: t("menu.checkForUpdates"),
          click: () => {
            lookForUpdates();
          },
        },
      ],
    },
    { type: "separator" },
    { label: t("menu.quit"), click: () => quitWithGoodBye() },
  ]);
}

/**
 * The size of the character in percent, to choose from
 */
function getSizeMenuItem(): MenuItemConstructorOptions {
  const { store } = getStateManager();
  const current = getClippyZoom(store.get("settings"));
  // The slider in the settings also allows sizes in between
  const levels = [...new Set([...CLIPPY_ZOOM_LEVELS, current])].sort(
    (a, b) => a - b,
  );
  const format = (zoom: number) => `${Math.round(zoom * 100)} %`;

  return {
    label: `${t("menu.size")} ${format(current)}`,
    submenu: levels.map((level) => ({
      label: format(level),
      type: "radio",
      checked: level === current,
      click: () => store.set("settings.clippyZoom", level),
    })),
  };
}

function getWindowOptions(): MenuItemConstructorOptions[] {
  const { store } = getStateManager();

  return [
    {
      label: t("menu.clippyOnTop"),
      type: "checkbox",
      checked: store.get("settings").clippyAlwaysOnTop,
      click: (menuItem) => {
        store.set("settings.clippyAlwaysOnTop", menuItem.checked);
      },
    },
    {
      label: t("menu.chatOnTop"),
      type: "checkbox",
      checked: store.get("settings").chatAlwaysOnTop,
      click: (menuItem) => {
        store.set("settings.chatAlwaysOnTop", menuItem.checked);
      },
    },
    { type: "separator" },
    {
      label: t("menu.toggleChat"),
      click: () => {
        // An open bubble may just have been covered
        const wasAway = showHiddenWindows();
        const wasBehind = returnToFront();

        if (!(wasAway || wasBehind) || !getChatWindow()?.isVisible()) {
          getMainWindow()?.webContents.send(IpcMessages.TOGGLE_BUBBLE);
        }
      },
    },
  ];
}

function getFileMenu(): MenuItemConstructorOptions[] {
  const template: MenuItemConstructorOptions[] = [
    {
      label: t("menu.newChat"),
      accelerator: "CmdOrCtrl+N",
      click: () => {
        getMainWindow()?.webContents.send(IpcMessages.CHAT_NEW_CHAT);
      },
    },
    { role: "close", label: t("menu.close") },
  ];

  if (process.platform === "win32") {
    template.push(
      { type: "separator" },
      {
        label: t("menu.settings"),
        click: () => openView("settings-general"),
        accelerator: "CmdOrCtrl+,",
      },
      getLanguageMenuItem(),
      { type: "separator" },
      {
        label: t("menu.checkForUpdates"),
        click: () => {
          lookForUpdates();
        },
      },
      { type: "separator" },
      { label: t("menu.quit"), click: () => quitWithGoodBye() },
    );
  }

  return template;
}

// Electron's own texts for these roles are always English
function getEditMenu(): MenuItemConstructorOptions[] {
  return [
    { role: "undo", label: t("menu.undo") },
    { role: "redo", label: t("menu.redo") },
    { type: "separator" },
    { role: "cut", label: t("menu.cut") },
    { role: "copy", label: t("menu.copy") },
    { role: "paste", label: t("menu.paste") },
    { role: "delete", label: t("menu.delete") },
    { type: "separator" },
    { role: "selectAll", label: t("menu.selectAll") },
  ];
}

function getViewMenu(): MenuItemConstructorOptions[] {
  return [
    {
      label: t("menu.chat"),
      click: () => openView("chat"),
    },
    {
      label: t("menu.chatHistory"),
      click: () => openView("chats"),
    },
    { type: "separator" },
    ...(process.platform === "win32" ? [] : [getLanguageMenuItem()]),
    {
      label: t("menu.toggleDevTools"),
      accelerator:
        process.platform === "darwin" ? "Alt+Command+I" : "Ctrl+Shift+I",
      click: () => toggleDevTools(),
    },
    { type: "separator" },
    {
      label: t("menu.resetZoom"),
      accelerator: "CmdOrCtrl+0",
      click: () => resetClippyZoom(),
    },
    {
      label: t("menu.zoomIn"),
      accelerator: "CmdOrCtrl+Plus",
      click: () => stepClippyZoom(1),
    },
    {
      label: t("menu.zoomOut"),
      accelerator: "CmdOrCtrl+-",
      click: () => stepClippyZoom(-1),
    },
  ];
}

function getSettingsMenuItem(): MenuItem {
  return new MenuItem({
    label: t("menu.settings"),
    submenu: Menu.buildFromTemplate([
      {
        label: t("menu.general"),
        click: () => openView("settings-general"),
        accelerator: "CmdOrCtrl+,",
      },
      {
        label: t("tab.provider"),
        click: () => openView("settings-provider"),
      },
      {
        label: t("tab.parameters"),
        click: () => openView("settings-parameters"),
      },
      {
        label: t("tab.about"),
        click: () => openView("settings-about"),
      },
    ]),
  });
}

function getHelpMenu(): MenuItemConstructorOptions[] {
  return [
    {
      label: t("menu.website"),
      click: () => {
        shell.openExternal("https://h0lzh0lz.github.io/clippy/");
      },
    },
    {
      label: t("menu.reportIssue"),
      click: () => {
        shell.openExternal("https://github.com/H0LZH0LZ/clippy/issues");
      },
    },
    {
      type: "separator",
    },
    {
      label: t("menu.debugger"),
      type: "checkbox",
      checked: getIsInspectorEnabled(),
      click: () => {
        getIsInspectorEnabled() ? closeInspector() : openInspector();
      },
    },
    {
      type: "separator",
    },
    {
      label: t("menu.openLogs"),
      click: () => {
        try {
          const fileTransport = getLogger().transports.file as FileTransport;
          const logPath = fileTransport.getFile();

          if (logPath?.path) {
            getLogger().info("Opening logs at", logPath.path);
            shell.showItemInFolder(logPath.path);
          }
        } catch (error) {
          getLogger().error("Failed to open logs", error);
          dialog.showMessageBox({
            type: "error",
            title: t("menu.logsErrorTitle"),
            message: t("menu.logsError", { error: `${error}` }),
          });
        }
      },
    },
  ];
}

/**
 * Show or hide the developer tools of the character and the speech bubble
 * together. Electron's own menu role only knows the focused window, so the
 * tools of the other one stayed open.
 */
function toggleDevTools() {
  const contents = BrowserWindow.getAllWindows().map(
    (window) => window.webContents,
  );
  const opened = contents.filter((content) => content.isDevToolsOpened());

  if (opened.length > 0) {
    opened.forEach((content) => content.closeDevTools());
  } else {
    // In windows of their own, there is no room inside of the small ones
    contents.forEach((content) => content.openDevTools({ mode: "detach" }));
  }
}

let isSayingGoodBye = false;

/**
 * Let the character say goodbye, then quit. Choosing it again quits at once.
 */
function quitWithGoodBye() {
  const window = getMainWindow();

  if (
    isSayingGoodBye ||
    !window ||
    window.isDestroyed() ||
    // Hidden, nobody would see it
    !window.isVisible()
  ) {
    app.quit();
    return;
  }

  isSayingGoodBye = true;
  getChatWindow()?.hide();
  sendClippyEvent("goodBye");
  setTimeout(() => app.quit(), GOOD_BYE_TIME);
}

/**
 * The "About" tab shows what comes out
 */
function lookForUpdates() {
  openView("settings-about");
  sendClippyEvent("checkUpdates");
  checkForUpdates();
}

function openView(view: BubbleView) {
  showHiddenWindows();
  returnToFront();
  getMainWindow()?.webContents.send(IpcMessages.SET_BUBBLE_VIEW, view);
}
