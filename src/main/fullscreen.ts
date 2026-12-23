import { getStateManager } from "./state";
import { sendBehindOthers, watchFullscreen } from "./tray-helper";
import {
  hideForFullscreen,
  isBehindOthers,
  showAfterFullscreen,
} from "./windows";

let isWatching = false;

/**
 * Hides Clippy while another program fills the whole screen it is on, like the
 * taskbar does. Electron cannot see the windows of other programs, so the
 * helper looks once a second, but only while the setting is on.
 */
export function updateFullscreenWatcher() {
  isWatching = !!getStateManager().store.get("settings").hideOnFullscreen;
  watchFullscreen(isWatching);

  if (!isWatching) {
    showAfterFullscreen();
  }
}

export function onFullscreenChange(isFullscreen: boolean) {
  if (isFullscreen && isWatching) {
    hideForFullscreen();
  } else {
    showAfterFullscreen();

    if (isBehindOthers()) {
      sendBehindOthers();
    }
  }
}
