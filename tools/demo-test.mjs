// Operates the live version of the project page like a visitor. Used by the
// workflow before the page is published.
//
//   node tools/demo-test.mjs <folder of the page> <path to Chrome>
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdtempSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";

const [site, chrome = "google-chrome"] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

// Runs inside of the page
async function operate() {
  const results = [];
  const check = (name, isOk, details = "") => results.push([!!isOk, name, String(details)]);
  const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
  const until = async (callback, time = 15000) => {
    for (const end = Date.now() + time; Date.now() < end; await wait(100)) {
      try {
        const value = callback();
        if (value) return value;
      } catch {
        // Not there yet
      }
    }
  };

  const isLive = await until(() => document.documentElement.classList.contains("islive"));
  check("replaces the picture", isLive);
  if (!isLive) return results;

  const live = document.getElementById("live");
  const bubble = () => live.contentDocument.getElementById("bubble");
  const all = (selector) => [...bubble().contentDocument.querySelectorAll(selector)];
  const click = (index) => all(".speech-bubble-actions button")[index].click();
  const answer = () => all(".message.is-clippy").at(-1)?.innerText || "";

  check("does not take the focus", document.activeElement !== live);
  check("draws the character", await until(() => live.contentDocument.querySelector("#root img").naturalWidth > 0));

  const list = [...document.querySelectorAll("[data-ask]")].find((element) => element.offsetWidth);
  for (const [index, text] of [[1, /Licht|light/], [5, /def /]]) {
    list.selectedIndex = index;
    list.dispatchEvent(new Event("change"));
    check(`answers question ${index}`, await until(() => text.test(answer()) && all(".message-footer .copy-button:not(.delete-button):not(.speak-button)").length >= all(".message.is-user").length), answer().slice(0, 60));
    await wait(500);
  }

  click(1);
  await wait(300);
  check("keeps a history", all("tbody tr").length === 1);
  click(2);
  await wait(300);
  const tabs = all("[role=tab]");
  check("shows the settings", tabs.length === 4);
  tabs[1].click();
  await wait(300);
  check("asks for no keys", all("input").every(({ type, offsetWidth }) => !["password", "text"].includes(type) || !offsetWidth));
  check("fits the width", document.documentElement.scrollWidth <= innerWidth);
  return results;
}

const server = createServer((request, response) => {
  const file = path.join(site, decodeURIComponent(new URL(request.url, "http://localhost").pathname).replace(/\/$/, "/index.html"));
  if (!existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const browser = spawn(
  chrome,
  ["--headless=new", "--no-sandbox", "--remote-debugging-port=9378", "--window-size=1280,1000", `--user-data-dir=${mkdtempSync(path.join(tmpdir(), "demo-"))}`, "about:blank"],
  { stdio: "ignore" },
);
let failures = 0;

try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    page = await fetch("http://127.0.0.1:9378/json").then((response) => response.json()).then((pages) => pages.find(({ type }) => type === "page")).catch(() => undefined);
  }

  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  let id = 0;
  const pending = new Map();
  const errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message.result);
    if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      pending.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${operate})()`, awaitPromise: true, returnByValue: true });
  const results = [...(result.value || [[false, "runs", exceptionDetails?.exception?.description]]), [errors.length === 0, "throws no errors", errors.join("\n")]];

  for (const [isOk, name, details] of results) {
    failures += isOk ? 0 : 1;
    console.log(isOk ? "ok    " : "FAILED", name, details);
  }
} catch (error) {
  failures++;
  console.log("FAILED", error);
} finally {
  browser.kill();
  server.close();
}

console.log(`${failures} failed`);
process.exit(failures ? 1 : 0);
