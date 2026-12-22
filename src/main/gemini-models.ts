import Store from "electron-store";

// Google does not offer every listed model to every account. This one answers
// if the selected model is refused; Google recommends it in that case.
export const REPLACEMENT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const store = new Store<{ unavailable: string[] }>({
  name: "gemini-models",
  defaults: { unavailable: [] },
});

export function isModelAvailable(model: string): boolean {
  return !store.get("unavailable").includes(model);
}

export function markModelUnavailable(model: string) {
  if (isModelAvailable(model)) {
    store.set("unavailable", [...store.get("unavailable"), model]);
  }
}

/**
 * Another key can belong to another account with other models
 */
export function resetModelAvailability() {
  store.set("unavailable", []);
}
