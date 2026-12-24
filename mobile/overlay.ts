import { registerPlugin } from "@capacitor/core";

import { SettingsState, getAnimationPause } from "../src/sharedState";

/**
 * The character on top of other apps, see OverlayService.java
 */

type OverlayPlugin = {
  addListener: (
    event: "open",
    listener: (how: OpenedAs) => void,
  ) => Promise<unknown>;
  getState: () => Promise<{
    // The system is set to its dark design
    dark: boolean;
    // The user has granted it in the settings of Android
    allowed: boolean;
    running: boolean;
    // Switched off with the button of the notification since the last call
    stoppedByUser: boolean;
  }>;
  requestPermission: () => Promise<void>;
  listen: (options: { language: string }) => Promise<{ text: string }>;
  start: (options: { zoom: number; pause: number }) => Promise<void>;
  stop: () => Promise<void>;
};

// How the app came to the screen: as the whole app, or by a tap on the
// character as a speech bubble over another app. Then x and y say where the
// character was, counted from the right and from the bottom.
export type OpenedAs = { compact: boolean; x?: number; y?: number };

const Overlay = registerPlugin<OverlayPlugin>("Overlay");

/**
 * Let the voice input of the phone listen. Returns what it understood, or
 * nothing if it was closed.
 */
export async function listen(language: string): Promise<string> {
  try {
    return (await Overlay.listen({ language })).text || "";
  } catch (error) {
    console.warn("Voice input did not work", error);

    return "";
  }
}

export function onOpened(listener: (how: OpenedAs) => void) {
  Overlay.addListener("open", listener).catch((): void => undefined);
}

// What the running one was started with
let shown = "";

// Also tells whether the system is set to its dark design
let onSystemDark: ((isDark: boolean) => void) | undefined;

export function onSystemDarkKnown(listener: (isDark: boolean) => void) {
  onSystemDark = listener;
}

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
    const { allowed, running, stoppedByUser, dark } = await Overlay.getState();

    onSystemDark?.(dark);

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
