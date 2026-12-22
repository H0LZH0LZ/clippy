import { clippyApi } from "./clippyApi";

// Voice typing is closed when nothing has been said for this long
export const VOICE_TIMEOUT = 20000;

let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Voice typing has been opened by Clippy: close it when it is not used
 */
export function startVoiceTimeout() {
  clearTimeout(timer);
  timer = setTimeout(stopVoiceInput, VOICE_TIMEOUT);
}

/**
 * Text has arrived in the message field, so voice typing is still in use
 */
export function extendVoiceTimeout() {
  if (timer !== undefined) {
    startVoiceTimeout();
  }
}

/**
 * Close voice typing, but only if Clippy has opened it
 *
 * @returns True if it was still open. The user may have closed it before.
 */
export async function stopVoiceInput(): Promise<boolean> {
  if (timer === undefined) {
    return false;
  }

  clearTimeout(timer);
  timer = undefined;

  return clippyApi.stopVoiceInput();
}

let isSwitching = false;

/**
 * The microphone was clicked: close voice typing if it is open, otherwise
 * start it.
 *
 * @returns True if voice typing has been started
 */
export async function toggleVoiceInput(): Promise<boolean> {
  // Opening and closing take a moment, a double click must not mix them up
  if (isSwitching) {
    return false;
  }

  isSwitching = true;

  try {
    if ((await stopVoiceInput()) || !(await clippyApi.startVoiceInput())) {
      return false;
    }

    startVoiceTimeout();

    return true;
  } finally {
    isSwitching = false;
  }
}
