// Operates a running app through the DevTools protocol. Used by the tests.
import { writeFileSync } from "node:fs";
import path from "node:path";

export const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

export const getPages = async (port) =>
  (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter(
    ({ type }) => type === "page",
  );

export const isMain = ({ url }) => url.includes("index.html");

export async function until(callback, time = 20000) {
  const end = Date.now() + time;
  let value;

  do {
    value = await Promise.resolve().then(callback).catch(() => undefined);
    if (value) return value;
    await wait(250);
  } while (Date.now() < end);

  return value;
}

export async function connect(page, output) {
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
