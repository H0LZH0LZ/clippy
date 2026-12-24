import { registerPlugin } from "@capacitor/core";

import { SettingsState, getAnimationPause } from "../src/sharedState";

/**
 * The character on top of other apps, see OverlayService.java
 */

type OverlayPlugin = {
  getState: () => Promise<{
    // The user has granted it in the settings of Android
    allowed: boolean;
    running: boolean;
    // Switched off with the button of the notification since the last call
    stoppedByUser: boolean;
  }>;
  requestPermission: () => Promise<void>;
  start: (options: { zoom: number; pause: number }) => Promise<void>;
  stop: () => Promise<void>;
};

const Overlay = registerPlugin<OverlayPlugin>("Overlay");

// What the running one was started with
let shown = "";

/**
 * Bring the character on top of other apps in line with the settings.
 * Returns false if the setting has to be switched off again.
 */
export async function syncOverlay(
  settings: SettingsState,
  // The user has just switched it on
  mayAsk = false,
): Promise<boolean> {
  try {
    const { allowed, running, stoppedByUser } = await Overlay.getState();

    if (!settings.showOverApps) {
      if (running) {
        await Overlay.stop();
      }

      return true;
    }

    if (stoppedByUser) {
      return false;
    }

    if (!allowed) {
      if (mayAsk) {
        await Overlay.requestPermission();

        return true;
      }

      // Came back from there without it, or it was taken away later
      return false;
    }

    const options = {
      zoom: settings.clippyZoom || 1,
      pause: getAnimationPause(settings),
    };
    const key = JSON.stringify(options);

    if (!running || key !== shown) {
      await Overlay.start(options);
      shown = key;
    }

    return true;
  } catch (error) {
    console.warn("Could not show the character on top of other apps", error);

    return false;
  }
}
