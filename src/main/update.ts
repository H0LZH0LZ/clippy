import { app, autoUpdater, dialog, shell } from "electron";
import { getLogger } from "./logger";
import { getStateManager } from "./state";
import { translate } from "../i18n";

const IS_UPDATE_FEED_CONFIGURED = false;

/**
 * Setup the auto updater
 */
export function setupAutoUpdater() {
  // This fork is not published through the upstream update feed. Pointing the
  // updater at it would replace this build with the original app, so
  // automatic updates stay off.
  getLogger().info("Auto updater is disabled in this build");
}

/**
 * Check if a new update is available
 *
 * @returns {Promise<boolean>} True if a new update is available, false otherwise
 */
export function getIsNewUpdateAvailable() {
  return new Promise((resolve, reject) => {
    if (!autoUpdater.getFeedURL()) {
      return reject(`The auto updater did not initialize with a feed URL`);
    }

    autoUpdater.once("update-available", () => {
      resolve(true);
    });

    autoUpdater.once("update-not-available", () => {
      resolve(false);
    });

    autoUpdater.checkForUpdates();
  });
}

/**
 * Check for updates
 *
 * @returns {Promise<void>}
 */
export async function checkForUpdates() {
  if (!IS_UPDATE_FEED_CONFIGURED) {
    const language = getStateManager().store.get("settings").language;

    return dialog.showMessageBox({
      type: "info",
      title: translate(language, "update.title"),
      message: translate(language, "update.noFeed"),
    });
  }

  try {
    const [comparisonString, isUpdateAvailable] = await Promise.all([
      getVersionComparisonString(),
      getIsNewUpdateAvailable(),
    ]);

    if (isUpdateAvailable) {
      await dialog.showMessageBox({
        type: "info",
        title: "Update Available",
        message: `${comparisonString} The auto updater is already downloading the update in the background.`,
      });
    } else {
      await dialog.showMessageBox({
        type: "info",
        title: "You're Up-to-Date",
        message: `${comparisonString} You are already using the latest version of Clippy.`,
      });
    }
  } catch (error) {
    const result = await dialog.showMessageBox({
      type: "error",
      title: "Update Check Failed",
      message: `An error occurred while running the auto updater: ${error}. Would you like to visit the homepage to check for updates manually?`,
      buttons: ["Open Homepage", "Cancel"],
    });

    if (result.response === 0) {
      shell.openExternal("https://felixrieseberg.github.io/clippy/");
    }
  }
}

/**
 * Get the version comparison string
 *
 * @returns {Promise<string>} The version comparison string
 */
export async function getVersionComparisonString() {
  const latestVersionTagName = await getLatestVersionFromGitHub();
  const latestVersionString = latestVersionTagName
    ? `  The latest published version is ${latestVersionTagName}.`
    : "";

  return `You are on version ${app.getVersion()}.${latestVersionString}`;
}

/**
 * Get's the latest version's tag_name from GitHub. Returns null if it fails.
 *
 * @returns {Promise<string>} The latest version from GitHub
 */
export async function getLatestVersionFromGitHub(): Promise<string | null> {
  try {
    const response = await fetch(
      "https://api.github.com/repos/felixrieseberg/clippy/releases/latest",
    );
    const data = await response.json();
    return data.tag_name;
  } catch (error) {
    getLogger().warn("Failed to fetch latest version from GitHub", error);

    return null;
  }
}
