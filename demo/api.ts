import type { BubbleView } from "../src/renderer/contexts/BubbleViewContext";
import type { ClippyApi } from "../src/renderer/clippyApi";
import type {
  ChatRecord,
  ChatWithMessages,
  Versions,
} from "../src/types/interfaces";
import {
  CHAT_WINDOW_MIN_HEIGHT,
  DEFAULT_SETTINGS,
  SettingsState,
  SharedState,
} from "../src/sharedState";
import { EMPTY_DEBUG_STATE } from "../src/debugState";
import { Language, translate } from "../src/i18n";
import { getWebSearchQuery, getWebSearchUrl } from "../src/web-search";
import { isNameOutdated, withName } from "../src/chat-name";
import { formatChat, getExportFileName } from "../src/chat-export";
import { getExampleAnswer } from "./answers";

// Set in vite.demo.config.ts
declare const __ELECTRON_VERSION__: string;

/**
 * Stand-in for the main process of the app. Everything is only kept until the
 * page is closed, and nothing is sent anywhere.
 */

const CHAT_WIDTH = 380;
// The character, matches #root in demo.css
const CHARACTER_HEIGHT = 93;
const CHARACTER_RIGHT = 14;
const CHARACTER_BOTTOM = 6;
// From the head to the right edge of the character
const HEAD_RIGHT = 62;

const root = document.getElementById("root")!;
const frame = document.getElementById("bubble") as HTMLIFrameElement;
const originalOpen = window.open.bind(window);

const params = new URLSearchParams(location.search);
let state: SharedState = {
  settings: {
    ...DEFAULT_SETTINGS,
    language: params.get("lang") === "en" ? "en" : "de",
    // The interface offers the chat once there are keys
    hasClaudeKey: true,
    hasGeminiKey: true,
    hasOpenaiKey: true,
    provider: "claude",
    providerMode: "auto",
  },
};

const chats = new Map<string, ChatWithMessages>();
const requests = new Map<string, AbortController>();
let requestedHeight = 0;
let isShown = false;
// The message field takes the focus when it appears. On a web page that would
// scroll and open the keyboard of phones, so it waits for the visitor.
let mayFocus = false;
let cursor: { x: number; y: number } | null = null;

let onChatRecordChanged: ((chat: ChatRecord) => void) | undefined;
let onStateChanged: ((state: SharedState) => void) | undefined;
let onBubbleTail: ((tail: number) => void) | undefined;
let onToggleBubble: (() => void) | undefined;
let onSetBubbleView: ((view: BubbleView) => void) | undefined;

const nothing = () => {};
const resolved = async () => {};
const wait = (time: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, time));
const getLanguage = (): Language => state.settings.language || "en";
const getZoom = () => state.settings.clippyZoom || 1;

// The page looks up the latest version after it has been loaded
const getVersion = () =>
  (window.parent !== window &&
    window.parent.document.querySelector(".ver")?.textContent?.slice(1)) ||
  "";

function tellPage(message: Record<string, unknown>) {
  if (window.parent !== window) {
    window.parent.postMessage({ clippy: true, ...message }, location.origin);
  }
}

// --- Windows ---------------------------------------------------------------

// A narrow screen shows the whole bubble smaller
const getScale = () => Math.min(1, window.innerWidth / CHAT_WIDTH);
const getTail = () =>
  Math.round((HEAD_RIGHT * getZoom() + CHARACTER_RIGHT) / getScale());

function placeWindows() {
  const scale = getScale();
  const bottom = CHARACTER_HEIGHT * getZoom() + CHARACTER_BOTTOM - 4;
  const room = (window.innerHeight - bottom) / scale;
  const height = Math.max(
    CHAT_WINDOW_MIN_HEIGHT,
    Math.min(room, requestedHeight || CHAT_WINDOW_MIN_HEIGHT),
  );

  root.style.transform = `scale(${getZoom()})`;
  frame.style.bottom = `${bottom}px`;
  frame.style.height = `${Math.round(height)}px`;
  frame.style.transform = `scale(${scale})`;
  frame.style.visibility = isShown ? "visible" : "hidden";
  onBubbleTail?.(getTail());
}

function applyFont() {
  const { defaultFont, defaultFontSize } = state.settings;

  for (const page of [document, frame.contentDocument]) {
    if (page) {
      page.documentElement.lang = getLanguage();
      page.documentElement.style.setProperty(
        "--font-size",
        `${defaultFontSize}px`,
      );
      page.querySelector(".clippy")?.setAttribute("data-font", defaultFont);
    }
  }
}

function applySettings() {
  placeWindows();
  applyFont();
  onStateChanged?.(state);
  tellPage({
    color: state.settings.bubbleColor,
    language: getLanguage(),
  });
}

function prepareWindow(view: Window & typeof globalThis) {
  const { prototype } = view.HTMLElement;
  const focus = prototype.focus;

  prototype.focus = function (options) {
    if (mayFocus) {
      focus.call(this, { ...options, preventScroll: true });
    }
  };

  for (const event of ["pointerdown", "keydown"]) {
    view.addEventListener(event, () => (mayFocus = true), true);
  }
}

// WindowPortal.tsx opens a window without an address for the bubble
window.open = (url, target, features) => {
  if (url) {
    return originalOpen(url, target, features);
  }

  isShown = true;
  placeWindows();
  // The container is only put into the frame after this call
  setTimeout(applyFont);

  return frame.contentWindow;
};

// --- Answers ---------------------------------------------------------------

async function answer(
  question: string,
  questions: string[],
  onChunk: (text: string) => void,
  signal: AbortSignal,
) {
  const query =
    state.settings.useWebSearch !== false
      ? getWebSearchQuery(questions)
      : undefined;

  if (query) {
    const url = getWebSearchUrl(query);

    originalOpen(url, "_blank", "noopener");

    return {
      text: translate(getLanguage(), "chat.webSearch", {
        link: `[${query.replace(/[[\]\\]/g, " ")}](${url.replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29"))})`,
      }),
    };
  }

  const text = getExampleAnswer(question, getLanguage());
  let written = "";

  await wait(1600);

  for (const chunk of text.match(/\S+\s*/g) || []) {
    if (signal.aborted) {
      return { text: written, aborted: true };
    }

    written += chunk;
    onChunk(chunk);
    await wait(45);
  }

  return { text };
}

// --- The interface the app has ---------------------------------------------

const api: ClippyApi = {
  toggleChatWindow: async () => {
    isShown = !isShown;
    placeWindows();
  },
  minimizeChatWindow: resolved,
  maximizeChatWindow: resolved,
  resizeChatWindow: async (height) => {
    requestedHeight = height;
    placeWindows();
  },
  onSetBubbleView: (callback) => (onSetBubbleView = callback),
  offSetBubbleView: () => (onSetBubbleView = undefined),
  popupAppMenu: nothing,
  startVoiceInput: async () => false,
  stopVoiceInput: async () => false,
  isStartedByUser: async () => true,
  getCursorOffset: async () => cursor,
  onClippyEvent: nothing,
  offClippyEvent: nothing,
  onToggleBubble: (callback) => (onToggleBubble = callback),
  offToggleBubble: () => (onToggleBubble = undefined),
  getBubbleTail: async () => getTail(),
  onBubbleTail: (callback) => (onBubbleTail = callback),
  offBubbleTail: () => (onBubbleTail = undefined),
  // The character of the page always sits in the bottom corner
  getBubbleBelow: async () => false,
  onBubbleBelow: nothing,
  offBubbleBelow: nothing,

  onStateChanged: (callback) => (onStateChanged = callback),
  offStateChanged: () => (onStateChanged = undefined),
  getFullState: async () => state,
  getState: async (key) =>
    key
      .split(".")
      .reduce((value: any, part) => value?.[part], state as unknown),
  setState: async (key, value) => {
    const [, name, part] = key.split(".") as [
      string,
      keyof SettingsState,
      string | undefined,
    ];
    const newValue = part
      ? { ...(state.settings[name] as object), [part]: value }
      : value;

    state = { settings: { ...state.settings, [name]: newValue } };
    applySettings();
  },
  openStateInEditor: resolved,

  onDebugStateChanged: nothing,
  offDebugStateChanged: nothing,
  getFullDebugState: async () => EMPTY_DEBUG_STATE,
  getDebugState: async () => undefined,
  setDebugState: resolved,
  openDebugStateInEditor: resolved,
  getDebugInfo: async () => ({
    platform: "browser",
    arch: "",
    versions: {},
    checks: {},
    gpu: undefined,
  }),

  getVersions: async () =>
    ({
      clippy: getVersion(),
      electron: __ELECTRON_VERSION__,
    }) as Versions,
  checkForUpdates: async () => tellPage({ show: "download" }),
  getUpdateStatus: async () => undefined,
  onUpdateStatus: nothing,
  offUpdateStatus: nothing,
  getUpdateNotice: async () => undefined,
  onUpdateNotice: nothing,
  offUpdateNotice: nothing,
  applyUpdate: resolved,

  getChatRecords: async () =>
    Object.fromEntries([...chats].map(([id, { chat }]) => [id, chat])),
  getChatWithMessages: async (id) => chats.get(id) || null,
  writeChatWithMessages: async ({ chat, messages }) => {
    if (messages.length === 0) {
      return undefined;
    }

    const stored = chats.get(chat.id)?.chat;
    const { name = undefined, nameSource = undefined } =
      (!isNameOutdated(stored, chat) && stored) || {};
    const named = withName({ ...chat, name, nameSource }, messages);

    chats.set(chat.id, { chat: named, messages });

    return named;
  },
  renameChat: async (id, name) => {
    const chat = chats.get(id);

    if (chat) {
      chat.chat = { ...chat.chat, name, nameSource: "user" };
      onChatRecordChanged?.(chat.chat);
    }
  },
  updateChatNames: resolved,
  onChatRecordChanged: (callback) => (onChatRecordChanged = callback),
  offChatRecordChanged: () => (onChatRecordChanged = undefined),
  exportChat: async (id) => {
    const chat = chats.get(id);

    if (!chat) {
      return false;
    }

    const link = document.createElement("a");

    link.href = URL.createObjectURL(
      new Blob([formatChat(chat, getLanguage())], { type: "text/markdown" }),
    );
    link.download = getExportFileName(chat.chat);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);

    return true;
  },
  deleteChat: async (id) => void chats.delete(id),
  deleteAllChats: async () => chats.clear(),
  onNewChat: nothing,
  offNewChat: nothing,

  cloudPrompt: async ({ requestUUID, messages }, onChunk) => {
    const controller = new AbortController();
    const questions = messages
      .filter(({ role }) => role === "user")
      .map(({ content }) => content)
      .reverse();

    requests.set(requestUUID, controller);

    try {
      return await answer(
        questions[0] || "",
        questions,
        onChunk,
        controller.signal,
      );
    } finally {
      requests.delete(requestUUID);
    }
  },
  cloudAbort: async (requestUUID) => requests.get(requestUUID)?.abort(),
  setCloudApiKey: async () => ({ ok: false, persisted: false }),
  clearCloudApiKey: resolved,
  listCloudModels: async () => ({ ok: false, models: [] }),
};

window.clippy = api;

// --- For the page around it ------------------------------------------------

const getField = () =>
  frame.contentDocument?.querySelector<HTMLTextAreaElement>(".chat-input");

/**
 * Type a question into the message field and send it
 */
async function ask(question: string) {
  const isBusy = () =>
    requests.size > 0 ||
    getField()?.closest(".chat-input-row")?.querySelector("button.primary")
      ?.textContent === translate(getLanguage(), "chat.abort");

  if (isBusy()) {
    return;
  }

  if (isShown) {
    onSetBubbleView?.("chat");
  } else {
    onToggleBubble?.();
  }

  await wait(60);

  const field = getField();

  if (!field) {
    return;
  }

  // React only notices a new value that is set like this
  Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )!.set!.call(field, question);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await wait(60);
  field.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    }),
  );
}

export type ClippyDemo = {
  ask: (question: string) => Promise<void>;
  set: (name: keyof SettingsState, value: unknown) => Promise<void>;
};

const demo: ClippyDemo = {
  ask,
  set: (name, value) => api.setState(`settings.${name}`, value),
};

Object.assign(window, { clippyDemo: demo });

function followCursor(view: Window, element?: Element | null) {
  view.addEventListener("mousemove", (event) => {
    const own = root.getBoundingClientRect();
    const outer = element?.getBoundingClientRect();

    cursor = {
      x: event.clientX - (outer?.left || 0) - (own.left + own.width / 2),
      y: event.clientY - (outer?.top || 0) - (own.top + own.height / 2),
    };
  });
}

/**
 * Render the interface as soon as the frame of the bubble can be used
 */
export function start(render: () => void) {
  const run = async () => {
    const view = frame.contentWindow as Window & typeof globalThis;

    prepareWindow(window);
    prepareWindow(view);
    view.focus = nothing;
    window.addEventListener("resize", placeWindows);
    followCursor(window);

    if (window.parent !== window) {
      followCursor(window.parent, window.frameElement);
    }

    placeWindows();
    render();

    // The page shows a picture until then
    while (!getField()) {
      await wait(50);
    }

    applyFont();
    tellPage({ ready: true });
  };

  // Firefox replaces the document of an empty frame once it has loaded
  if (document.readyState === "complete") {
    run();
  } else {
    window.addEventListener("load", run, { once: true });
  }
}
