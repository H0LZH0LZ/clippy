import { useSyncExternalStore } from "react";

/**
 * Whether the system is set to its dark design. The bubble follows it when
 * its color is set to "system".
 */

const query = window.matchMedia?.("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();
let isDark = !!query?.matches;

/**
 * Also called by the Android app, which asks Android itself: its web view
 * only notices a change when the app is started again.
 */
export function setSystemDark(value: boolean) {
  if (value !== isDark) {
    isDark = value;
    listeners.forEach((listener) => listener());
  }
}

export function isSystemDark(): boolean {
  return isDark;
}

query?.addEventListener?.("change", (event) => setSystemDark(event.matches));

export function useSystemDark(): boolean {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);

    return () => listeners.delete(listener);
  }, isSystemDark);
}
