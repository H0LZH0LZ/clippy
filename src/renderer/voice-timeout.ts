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
 */
export function stopVoiceInput() {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
    clippyApi.stopVoiceInput();
  }
}
