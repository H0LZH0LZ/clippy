import { ANIMATIONS, Animation } from "./clippy-animations";
import { ClippyAnimator } from "./clippy-animator";
import { clippyApi } from "./clippyApi";

export const ANIMATION_KEYS = Object.keys(ANIMATIONS);

// Still pictures and very short ones, which would not be seen in an answer
const STILL_KEYS = ["Default", "RestPose", "Show", "Hide"];

/**
 * The animations an answer can choose from, as listed in the system prompt
 */
export const ANSWER_KEYS_BRACKETS = ANIMATION_KEYS.filter(
  (k) => !STILL_KEYS.includes(k),
).map((k) => `[${k}]`);

export const EMPTY_ANIMATION: Animation = {
  src: `data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==`,
  length: 0,
};

export const animator = new ClippyAnimator({
  animations: ANIMATIONS,
  emptyAnimation: EMPTY_ANIMATION,
  getCursorOffset: () => clippyApi.getCursorOffset(),
});

// The next animation has to be on screen the moment the last one ends, so
// all of them are loaded and unpacked before they are needed. The list keeps
// them from being thrown away again.
const loaded = Object.values(ANIMATIONS).map(({ src }) => {
  const image = new Image();

  image.src = src;
  image.decode?.().catch((): void => undefined);

  return image;
});

export const LOADED_ANIMATIONS = loaded.length;
