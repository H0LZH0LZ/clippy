import type { ClippyApi } from "../src/renderer/clippyApi";

/**
 * The page of the character on top of other apps: only its picture, with the
 * animations it also plays in the app while nothing happens.
 */

// The animations ask for the mouse pointer. There is none.
window.clippy = {
  getCursorOffset: async (): Promise<null> => null,
} as unknown as ClippyApi;

const image = document.getElementById("character") as HTMLImageElement;
const pause = Number(new URLSearchParams(location.search).get("pause"));

// Only loaded now, it looks for window.clippy
import("../src/renderer/clippy-animation-helpers").then(({ animator }) => {
  if (Number.isFinite(pause)) {
    animator.setPause(pause);
  }

  animator.start((animation) => (image.src = animation.src));
});
