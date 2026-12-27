// Starts the packaged app with a profile of its own and operates it through the
// DevTools protocol. Used by the workflow for the systems nobody tests by hand.
//
//   node tools/smoke-test.mjs <path to the executable> <folder for screenshots>
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

const [executable, output = "screenshots"] = process.argv.slice(2);
const PORT = 9377;
const profile = mkdtempSync(path.join(tmpdir(), "clippy-test-"));
const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
let failures = 0;

mkdirSync(output, { recursive: true });

function check(name, isOk, details = "") {
  failures += isOk ? 0 : 1;
  console.log(isOk ? "ok    " : "FAILED", name, details);
}

async function until(callback, time = 20000) {
  const end = Date.now() + time;
  let value;

  do {
    value = await Promise.resolve().then(callback).catch(() => undefined);
    if (value) return value;
    await wait(250);
  } while (Date.now() < end);

  return value;
}

async function connect(page) {
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  const pending = new Map();
  let lastId = 0;

  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };

  const send = (method, params = {}) =>
    new Promise((resolve) => {
      pending.set(++lastId, resolve);
      socket.send(JSON.stringify({ id: lastId, method, params }));
    });

  return {
    async run(expression) {
      const { result } = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });

      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description);
      }

      return result.result.value;
    },
    async screenshot(name) {
      const { result } = await send("Page.captureScreenshot");
      writeFileSync(path.join(output, `${name}.png`), result.data, "base64");
    },
  };
}

function captureScreen(name) {
  const file = path.join(output, `${name}.png`);

  try {
    if (process.platform === "win32") {
      return;
    }

    if (process.platform === "darwin") {
      execFileSync("screencapture", ["-x", file], { timeout: 15000 });
    } else {
      execFileSync("import", ["-window", "root", file], { timeout: 15000 });
    }
  } catch (error) {
    console.log("No picture of the screen:", error.message);
  }
}

const app = spawn(
  executable,
  [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`],
  { stdio: "inherit" },
);
let exitCode;
app.on("exit", (code, signal) => (exitCode = code ?? signal));

const getPages = async () =>
  (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter(
    ({ type }) => type === "page",
  );
const isMain = ({ url }) => url.includes("index.html");

try {
  const mainPage = await until(async () => (await getPages()).find(isMain), 60000);
  check("starts", !!mainPage, `exit code ${exitCode}`);

  const main = await connect(mainPage);
  await until(() => main.run("!!window.clippy"));

  if (process.platform === "win32") {
    await main.run("clippy.setState('settings.openAtLogin', true)");

    const command = await until(() =>
      execFileSync("reg", [
        "query",
        "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
      ])
        .toString()
        .split(/\r?\n/)
        .find((line) => line.includes("Clippy")),
    );
    check(
      "starts at sign-in",
      /Update\.exe"? "?--processStart"? "?Clippy\.exe"? "?--process-start-args"? "?--autostart"?\s*$/.test(command),
      command,
    );
  }

  await main.run("clippy.setState('settings.openAtLogin', false)");
  const key = await main.run("clippy.setCloudApiKey('claude', 'not-a-real-key')");
  check("saves a key", key.ok && (key.persisted || process.platform === "linux"), JSON.stringify(key));

  // Their libraries are loaded on demand. The key is wrong and there may be no
  // connection, but the error must not come from Clippy itself.
  await main.run("clippy.setCloudApiKey('gemini', 'not-a-real-key')");

  for (const provider of ["claude", "gemini"]) {
    const { error } = await main.run(`clippy.listCloudModels('${provider}')`);
    check(
      `loads the library of ${provider}`,
      !!error && !/app is ready|cannot find|is not a |undefined/i.test(error),
      error,
    );
  }

  check("draws the character", await until(() => main.run("document.querySelector('img')?.naturalWidth > 0")));

  const chatPage = await until(async () => (await getPages()).find((page) => !isMain(page)));
  check("opens the speech bubble", !!chatPage);

  const chat = await connect(chatPage);
  check("shows the message field", await until(() => chat.run("!!document.querySelector('.chat-input')")));

  check(
    "offers voice input on Windows only",
    (await chat.run("!!document.querySelector('.voice-button')")) === (process.platform === "win32"),
  );

  await wait(1500);

  // The outline is drawn by the window code once it knows the height. The
  // bubble may still be moving there, which takes a while on slow computers.
  let bubbleSize = {};
  const isFitting = await until(async () => {
    bubbleSize = JSON.parse((await chat.run(`(() => {
    const stage = document.querySelector('.speech-bubble-stage');
    const path = document.querySelector('.speech-bubble-shape path');
    return JSON.stringify({
      stage: Math.round(stage?.getBoundingClientRect().height || 0),
      window: window.innerHeight,
      outline: (path?.getAttribute('d') || '').length,
      moving: !!stage?.classList.contains('is-resizing'),
    });
  })()`)) || "{}");

    return (bubbleSize.outline > 20 &&
      bubbleSize.stage > 100 &&
      Math.abs(bubbleSize.stage - bubbleSize.window) <= 1 &&
      !bubbleSize.moving
    );
  });
  check("draws the bubble as tall as its window", !!isFitting, JSON.stringify(bubbleSize));

  await chat.screenshot("chat");
  captureScreen("screen-chat");

  await chat.run("[...document.querySelectorAll('.speech-bubble-actions button')][2].click()");
  await wait(600);

  const tabs = await chat.run("document.querySelectorAll('[role=tab]').length");
  check("shows the tabs", tabs === 4, tabs);

  for (let tab = 0; tab < tabs; tab++) {
    await chat.run(`document.querySelectorAll('[role=tab]')[${tab}].click()`);
    await wait(500);
    const isGood = await chat.run(
      "(() => { const panel = document.querySelector('[role=tabpanel]'); return !!panel.innerText.trim() && panel.scrollWidth <= panel.clientWidth })()",
    );
    check(`tab ${tab + 1}`, isGood);

    if (tab === 3) {
      check("looks for updates", await chat.run("document.querySelector('#autoUpdate')?.checked === true"));
    }

    await chat.screenshot(`tab-${tab + 1}`);
  }

  for (const color of ["darkgray", "white", "yellow"]) {
    await main.run(`clippy.setState('settings.bubbleColor', '${color}')`);
    await wait(700);
    check(color, await chat.run(`!!document.querySelector('.is-${color}')`));
    captureScreen(`screen-${color}`);
  }

  for (const zoom of [1.5, 0.5, 1]) {
    await main.run(`clippy.setState('settings.clippyZoom', ${zoom})`);
    await wait(1500);
    const [left, top, right, bottom, width] = await main.run(
      "(() => { const box = document.querySelector('img').getBoundingClientRect(); return [box.left, box.top, box.right - innerWidth, box.bottom - innerHeight, innerWidth] })()",
    );
    check(
      `size ${zoom * 100}%`,
      left >= -1 && top >= -1 && right <= 1 && bottom <= 1 && Math.abs(width - 125 * zoom) <= 3,
      JSON.stringify([left, top, right, bottom, width]),
    );
  }

  const log = [
    path.join(profile, "logs", "main.log"),
    path.join(homedir(), "Library", "Logs", "Clippy", "main.log"),
    path.join(homedir(), ".config", "Clippy", "logs", "main.log"),
  ].find(existsSync);
  const text = log ? readFileSync(log, "utf8") : "";
  if (process.platform === "win32") {
    check("watches for full screen programs", text.includes("Fullscreen: watching"));
    check("keeps the helper for the icon", !text.includes("Tray: the helper"));
  }

  check("creates the icon next to the clock", text.includes("Tray: icon created"), log);
  const errors = text.split("\n").filter((line) => line.includes("[error]"));
  check("logs no errors", errors.length === 0, errors.join("\n"));
  check("keeps running", exitCode === undefined, exitCode);
} catch (error) {
  failures++;
  console.log("FAILED", error);
  captureScreen("screen-error");
} finally {
  app.kill();
}

console.log(`${failures} failed`);
process.exit(failures ? 1 : 0);
