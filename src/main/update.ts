import fs from "fs";
import path from "path";
import {
  app,
  autoUpdater,
  dialog,
  Notification,
  powerMonitor,
  shell,
} from "electron";

import { translate, TranslationKey } from "../i18n";
import { IpcMessages } from "../ipc-messages";
import type { UpdateNotice } from "../types/interfaces";
import { getLogger } from "./logger";
import { getStateManager } from "./state";
import { getMainWindow, sendClippyEvent } from "./windows";

const REPOSITORY = "H0LZH0LZ/clippy";
// Holds "RELEASES" and the package it names, which is all Squirrel needs
const FEED_URL = `https://github.com/${REPOSITORY}/releases/latest/download`;
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPOSITORY}/releases/latest`;
const DOWNLOAD_PAGE = "https://h0lzh0lz.github.io/clippy/#kap1";

// After the start and after standby, when the network may need a moment
const FIRST_CHECK_DELAY = 10 * 1000;
const CHECK_INTERVAL = 60 * 60 * 1000;

type CheckResult = "latest" | "downloading" | "ready" | "available" | "failed";

let isDownloading = false;
let isReady = false;
let notice: UpdateNotice | undefined;

/**
 * Only the installed Windows app can replace itself. macOS demands a paid
 * signature for that, and on Linux it is up to the package manager.
 */
function canUpdateItself(): boolean {
  return (
    process.platform === "win32" &&
    app.isPackaged &&
    fs.existsSync(
      path.resolve(path.dirname(process.execPath), "..", "Update.exe"),
    )
  );
}

/**
 * Look for a new version regularly. On Windows it is downloaded in the
 * background and used from the next start on. Either way the user gets a hint.
 */
export function setupAutoUpdater() {
  if (!app.isPackaged) {
    return;
  }

  if (canUpdateItself()) {
    autoUpdater.setFeedURL({ url: FEED_URL });
    autoUpdater.on("update-available", () => {
      isDownloading = true;
      getLogger().info("Update: downloading a new version");
    });
    autoUpdater.on("update-downloaded", (_event, _notes, name) => {
      isDownloading = false;
      isReady = true;
      getLogger().info(`Update: ${name} is used from the next start on`);
      announce({ kind: "ready" });
    });
    autoUpdater.on("error", (error) => {
      isDownloading = false;
      getLogger().warn("Update: failed", error);
    });
  }

  const checkInBackground = async () => {
    if (getStateManager().store.get("settings").autoUpdate === false) {
      return;
    }

    const { result, version } = await check();

    if (result === "available" && version !== notice?.version) {
      announce({ kind: "available", version });
    }
  };

  setTimeout(checkInBackground, FIRST_CHECK_DELAY);
  setInterval(checkInBackground, CHECK_INTERVAL);
  powerMonitor.on("resume", () =>
    setTimeout(checkInBackground, FIRST_CHECK_DELAY),
  );
}

/**
 * Look for a new version now and tell the result. Chosen in the menu or in
 * the settings.
 */
export async function checkForUpdates() {
  const { result, version } = await check();
  const texts: Record<CheckResult, TranslationKey> = {
    latest: "update.latest",
    downloading: "update.downloading",
    ready: "update.ready",
    available: "update.available",
    failed: "update.failed",
  };
  const actions: Partial<Record<CheckResult, TranslationKey>> = {
    ready: "update.restart",
    available: "update.openPage",
    failed: "update.openPage",
  };
  const action = actions[result];
  const { response } = await dialog.showMessageBox({
    type: result === "failed" ? "warning" : "info",
    title: t("update.title"),
    message: t(texts[result], { version: version || app.getVersion() }),
    buttons: action ? [t(action), t("update.later")] : ["OK"],
    defaultId: 0,
    cancelId: action ? 1 : 0,
  });

  if (!action || response !== 0) {
    return;
  }

  applyUpdate();
}

/**
 * Restart into the downloaded version, or open the page to download it from
 */
export function applyUpdate() {
  if (isReady) {
    autoUpdater.quitAndInstall();
  } else {
    shell.openExternal(DOWNLOAD_PAGE);
  }
}

/**
 * What the bubble tells about a new version, if there is one
 */
export function getUpdateNotice(): UpdateNotice | undefined {
  return notice;
}

async function check(): Promise<{ result: CheckResult; version?: string }> {
  if (isReady) {
    return { result: "ready" };
  }

  if (isDownloading) {
    return { result: "downloading" };
  }

  if (canUpdateItself()) {
    return { result: await checkWithSquirrel() };
  }

  try {
    const version = await getLatestVersion();

    return isNewer(version, app.getVersion())
      ? { result: "available", version }
      : { result: "latest" };
  } catch (error) {
    getLogger().warn("Update: could not look for a new version", error);

    return { result: "failed" };
  }
}

function checkWithSquirrel(): Promise<CheckResult> {
  return new Promise((resolve) => {
    const finish = (result: CheckResult) => {
      autoUpdater.off("update-available", onAvailable);
      autoUpdater.off("update-not-available", onLatest);
      autoUpdater.off("error", onError);
      resolve(result);
    };
    const onAvailable = () => finish("downloading");
    const onLatest = () => finish("latest");
    const onError = () => finish("failed");

    autoUpdater.on("update-available", onAvailable);
    autoUpdater.on("update-not-available", onLatest);
    autoUpdater.on("error", onError);
    autoUpdater.checkForUpdates();
  });
}

/**
 * The version in the label of the download for this system, for example
 * "macOS 0.5.70". The systems are built independently, so the version in the
 * name of the release may not be there for all of them yet.
 */
async function getLatestVersion(): Promise<string> {
  const response = await fetch(LATEST_RELEASE_URL);
  const { name, assets } = (await response.json()) as {
    name?: string;
    assets?: Array<{ name: string; label?: string | null }>;
  };
  const label =
    process.platform === "win32"
      ? name
      : assets?.find((asset) => asset.name === getDownloadName())?.label;
  const version = /\d+\.\d+\.\d+/.exec(label || "")?.[0];

  if (!version) {
    throw new Error(`No version in the release (HTTP ${response.status})`);
  }

  return version;
}

function getDownloadName(): string {
  if (process.platform === "darwin") {
    return process.arch === "arm64"
      ? "Clippy-macOS-Apple-Silicon.zip"
      : "Clippy-macOS-Intel.zip";
  }

  return "Clippy-Linux-x64.deb";
}

export function isNewer(version: string, current: string): boolean {
  return version.localeCompare(current, "en", { numeric: true }) > 0;
}

/**
 * Clippy waves, the system shows a notification and the bubble a hint
 */
function announce(newNotice: UpdateNotice) {
  notice = newNotice;
  sendClippyEvent("attention");

  const window = getMainWindow();

  if (window && !window.isDestroyed()) {
    window.webContents.send(IpcMessages.UPDATE_NOTICE, notice);
  }

  if (!Notification.isSupported()) {
    return;
  }

  const isRestart = notice.kind === "ready";
  const notification = new Notification({
    title: isRestart
      ? t("update.ready")
      : t("update.available", { version: notice.version || "" }),
    body: t(isRestart ? "update.clickToRestart" : "update.clickToOpen"),
  });

  notification.on("click", () => applyUpdate());
  // macOS refuses them to apps without a paid signature
  notification.on("failed", (_event, error) =>
    getLogger().info(`Update: no notification, ${error}`),
  );
  notification.show();
}

function t(key: TranslationKey, values?: Record<string, string>): string {
  const { language } = getStateManager().store.get("settings");

  return translate(language, key, values);
}
