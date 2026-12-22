import Store from "electron-store";

// Google does not offer every listed model to every account. The ones that were
// refused are remembered here.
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
