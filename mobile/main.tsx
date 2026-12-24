// Has to come first: the interface looks for window.clippy when it is loaded
import { start } from "./api";

import { createRoot } from "react-dom/client";

import { App } from "../src/renderer/components/App";
import "./mobile.css";

/**
 * The Android app: the interface of the desktop app, with the part that runs
 * outside of the window rebuilt for a phone in api.ts.
 */
start(() => createRoot(document.getElementById("root")!).render(<App />));
