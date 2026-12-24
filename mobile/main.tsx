import { createRoot } from "react-dom/client";

import { start } from "./api";

/**
 * The Android app: the interface of the desktop app, with the part that runs
 * outside of the window rebuilt for a phone in api.ts.
 *
 * The interface looks for window.clippy when it is loaded, so it is only
 * loaded once api.ts has put it there.
 */
start(async () => {
  const { App } = await import("../src/renderer/components/App");

  // After the styles of the interface, which it changes
  await import("./mobile.css");

  createRoot(document.getElementById("root")!).render(<App />);
});
