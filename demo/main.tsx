// Has to come first: the interface looks for window.clippy when it is loaded
import { start } from "./api";

import { createRoot } from "react-dom/client";

import { App } from "../src/renderer/components/App";
import "./demo.css";

/**
 * The live version on the project page: the interface of the app, unchanged,
 * with a stand-in for the part that runs outside of the browser.
 */
start(() => createRoot(document.getElementById("root")!).render(<App />));
