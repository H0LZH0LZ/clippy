import { App as NativeApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";

import type { BubbleView } from "../src/renderer/contexts/BubbleViewContext";
import type { ClippyApi } from "../src/renderer/clippyApi";
import type {
  ChatRecord,
  UpdateStatus,
  Versions,
} from "../src/types/interfaces";
import {
  CHAT_WINDOW_MIN_HEIGHT,
  ChatProvider,
  DEFAULT_SETTINGS,
  SettingsState,
  SharedState,
  getActiveProvider,
  getBubbleAppearance,
} from "../src/sharedState";
import { EMPTY_DEBUG_STATE } from "../src/debugState";
import { Language } from "../src/i18n";
import {
  getAnsweringProvider,
  getNamePrompt,
  isNameOutdated,
  needsModelName,
  parseModelName,
  withName,
} from "../src/chat-name";
import { formatChat } from "../src/chat-export";
import { CloudEngine } from "../src/cloud-engine";
import { ChatStore } from "./chat-store";
import { setSystemDark, isSystemDark } from "../src/renderer/system-theme";
import {
  OpenedAs,
  listen,
  onOpened,
  onSystemDarkKnown,
  syncOverlay,
} from "./overlay";

// Set in vite.mobile.config.ts
declare const __APP_VERSION__: string;

/**
 * What the main process does in the desktop app, for a phone: settings and
 * chats are kept on the device, the keys in the key store of Android, and the
 * providers are asked directly from here.
 */

const PROVIDERS = ["claude", "gemini", "openai"] as const;
const SETTINGS_KEY = "clippy.settings";
const UNAVAILABLE_KEY = "clippy.unavailable-models";
const RELEASE_URL =
  "https://api.github.com/repos/H0LZH0LZ/clippy/releases/tags/windows-latest";
const DOWNLOAD_NAME = "Clippy-Android.apk";
const VERSIONED_DOWNLOAD = /^Clippy-Android-\d.*\.apk$/;

// The bubble is never narrower than on a computer. A narrower screen shows
// all of it smaller.
const CHAT_WIDTH = 380;
// The character, matches #root in mobile.css
const CHARACTER_WIDTH = 124;
const CHARACTER_HEIGHT = 93;
const CHARACTER_RIGHT = 14;
const CHARACTER_BOTTOM = 6;
// From the head to the right edge of the character
const HEAD_RIGHT = 62;
// As a bubble over another app there is at least this much room for it, or
// the character moves down
const COMPACT_MIN_ROOM = 300;
const MAX_CHATS_NAMED_AT_ONCE = 20;
const MAX_NAME_FAILURES = 3;

const root = document.getElementById("root")!;
const frame = document.getElementById("bubble") as HTMLIFrameElement;

let state: SharedState = { settings: { ...DEFAULT_SETTINGS } };
let requestedHeight = 0;
let isShown = false;
let updateStatus: UpdateStatus | undefined;
let downloadUrl: string | undefined;
let nameFailures = 0;
let nameQueue: Promise<void> = Promise.resolve();
const namesWaiting = new Set<string>();

let onChatRecordChanged: ((chat: ChatRecord) => void) | undefined;
let onStateChanged: ((state: SharedState) => void) | undefined;
let onBubbleTail: ((tail: number) => void) | undefined;
let onBubbleBelow: ((isBelow: boolean) => void) | undefined;
let onSetBubbleView: ((view: BubbleView) => void) | undefined;
let onToggleBubble: (() => void) | undefined;
// What the interface thinks: it closes and opens the bubble by turns
let isBubbleOpen = true;
// Set while the app is only a speech bubble over another app
let compact: OpenedAs | undefined;
let onUpdateStatus: ((status: UpdateStatus) => void) | undefined;

const chats = new ChatStore();
const nothing = (): void => undefined;
const resolved = async (): Promise<void> => undefined;
const getLanguage = (): Language => state.settings.language || "en";
const getZoom = () => state.settings.clippyZoom || 1;

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

async function openExternal(url: string) {
  await Browser.open({ url });
}

// --- Providers -------------------------------------------------------------

const engine = new CloudEngine({
  getSettings: () => state.settings,
  setGeminiModel: (model) => void api.setState("settings.geminiModel", model),
  openExternal,
  isModelAvailable: (model) =>
    !readJson<string[]>(UNAVAILABLE_KEY, []).includes(model),
  markModelUnavailable: (model) =>
    localStorage.setItem(
      UNAVAILABLE_KEY,
      JSON.stringify([
        ...new Set([...readJson<string[]>(UNAVAILABLE_KEY, []), model]),
      ]),
    ),
  info: (message, detail) => console.info(message, detail ?? ""),
  warn: (message, detail) => console.warn(message, detail ?? ""),
  browser: true,
});

const getKeyName = (provider: ChatProvider) => `api-key.${provider}`;

async function loadApiKeys() {
  for (const provider of PROVIDERS) {
    try {
      const key = await SecureStorage.get(getKeyName(provider));

      if (typeof key === "string" && key) {
        engine.setApiKey(provider, key);
      }
    } catch (error) {
      console.warn(`Could not read the key for ${provider}`, error);
    }
  }
}

/**
 * The interface only learns whether a key is there
 */
function withKeyState(settings: SettingsState): SettingsState {
  const result = {
    ...settings,
    hasClaudeKey: engine.hasApiKey("claude"),
    hasGeminiKey: engine.hasApiKey("gemini"),
    hasOpenaiKey: engine.hasApiKey("openai"),
  };

  // Keep the selection on a provider that can actually answer
  result.provider = getActiveProvider(result) || result.provider;

  return result;
}

let overlayQueue: Promise<void> = Promise.resolve();

/**
 * Show or hide the character on top of other apps as the settings say. One
 * after the other: a slider changes the settings many times a second.
 */
function updateOverlay(mayAsk = false) {
  overlayQueue = overlayQueue.then(async () => {
    const isPossible = await syncOverlay(state.settings, mayAsk);

    // Not allowed, or switched off with the button of the notification
    if (!isPossible && state.settings.showOverApps) {
      setSettings({ ...state.settings, showOverApps: false });
    }
  });
}

function setSettings(settings: SettingsState, mayAskForOverlay = false) {
  state = { settings: withKeyState(settings) };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  applySettings();
  updateOverlay(mayAskForOverlay);
}

// --- Names of the chats ----------------------------------------------------

async function setName(
  id: string,
  name: Pick<ChatRecord, "name" | "nameSource" | "nameCheckedAt">,
) {
  const found = await chats.get(id);

  if (found) {
    const chat = { ...found.chat, ...name };

    await chats.put({ chat, messages: found.messages });
    onChatRecordChanged?.(chat);
  }
}

async function nameChat(id: string) {
  const found = await chats.get(id);

  if (
    !found ||
    nameFailures >= MAX_NAME_FAILURES ||
    !needsModelName(found.chat, found.messages)
  ) {
    return;
  }

  const provider = getAnsweringProvider(found.messages) as ChatProvider;

  if (!engine.hasApiKey(provider)) {
    return;
  }

  const { systemPrompt, content } = getNamePrompt(
    found.chat,
    found.messages,
    getLanguage(),
  );
  const name = parseModelName(
    await engine.complete(provider, systemPrompt, content),
  );
  const current = (await chats.get(id))?.chat;

  // The user was faster
  if (!current || current.nameSource === "user") {
    return;
  }

  nameFailures = 0;
  await setName(id, {
    // An unusable answer counts as a check, or it would be asked every time
    name: name || current.name,
    nameSource: "model",
    nameCheckedAt: found.messages.length,
  });
}

/**
 * Let a model name a chat. One after the other, in the background.
 */
function updateChatName(id: string) {
  if (!namesWaiting.has(id)) {
    namesWaiting.add(id);
    nameQueue = nameQueue
      .then(() => nameChat(id))
      .catch((error) => {
        nameFailures++;
        console.warn("Could not name a chat", String(error));
      })
      .finally(() => void namesWaiting.delete(id));
  }
}

// --- Layout ----------------------------------------------------------------

// The parts of the screen that the status bar and the buttons of Android cover
const probe = document.createElement("div");

probe.style.cssText =
  "position:fixed;visibility:hidden;pointer-events:none;" +
  "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) " +
  "env(safe-area-inset-bottom,0px) 0";
document.body.appendChild(probe);

function getInsets() {
  const style = getComputedStyle(probe);

  return {
    top: parseFloat(style.paddingTop) || 0,
    right: parseFloat(style.paddingRight) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
  };
}

const getScale = () => Math.min(1, window.innerWidth / CHAT_WIDTH);

// The page gets shorter while the keyboard is open. Its full height is the
// tallest one seen at this width.
let fullSize = { width: window.innerWidth, height: window.innerHeight };

let restingInset = 0;

function getKeyboardHeight() {
  if (
    window.innerWidth !== fullSize.width ||
    window.innerHeight > fullSize.height
  ) {
    fullSize = { width: window.innerWidth, height: window.innerHeight };
  }

  const missing = fullSize.height - window.innerHeight;

  // Smaller changes are bars of the system that come and go
  return missing > 100 ? missing : 0;
}

/**
 * Where the character stands, counted from the right and from the bottom of
 * the page: in its corner, or where it was on top of the other app. There the
 * bubble opens downwards if the character is in the upper half of the screen.
 */
function getCharacterPlace() {
  const insets = getInsets();
  const height = CHARACTER_HEIGHT * getZoom();
  const width = CHARACTER_WIDTH * getZoom();

  if (!compact) {
    return {
      right: CHARACTER_RIGHT + insets.right,
      bottom: CHARACTER_BOTTOM + insets.bottom,
      isBelow: false,
    };
  }

  const right = Math.max(
    insets.right,
    Math.min((compact.x || 0) + insets.right, window.innerWidth - width),
  );
  // The keyboard takes the lower part of the page away. Everything here
  // counts from the bottom of the whole screen first, so the character
  // stays where it is on the screen when the keyboard opens.
  const keyboard = getKeyboardHeight();
  const screenHeight = window.innerHeight + keyboard;

  // The buttons of Android, which the keyboard also covers
  if (!keyboard) {
    restingInset = insets.bottom;
  }

  const onScreen = Math.max(
    restingInset,
    Math.min(
      (compact.y || 0) + restingInset,
      screenHeight - insets.top - height,
    ),
  );
  const isBelow = onScreen + height / 2 > screenHeight / 2;
  // What the bubble needs on its side of the character: as much as it has
  // asked for, within limits
  const room =
    Math.max(
      CHAT_WINDOW_MIN_HEIGHT,
      Math.min(COMPACT_MIN_ROOM, requestedHeight || COMPACT_MIN_ROOM),
    ) *
      getScale() +
    8;
  const highest = window.innerHeight - insets.top - height;
  // Counted from the bottom of the page, which ends at the keyboard
  const bottom = onScreen - keyboard;

  return {
    right,
    // It only moves as far as the bubble and the keyboard make it
    bottom: isBelow
      ? Math.min(highest, Math.max(bottom, insets.bottom + room))
      : Math.max(insets.bottom, Math.min(bottom, highest - room)),
    isBelow,
  };
}

// From the right edge of the bubble to its tip, which points at the head
const getTail = () =>
  Math.round(
    Math.min(
      (HEAD_RIGHT * getZoom() + getCharacterPlace().right) / getScale(),
      window.innerWidth / getScale() - 40,
    ),
  );

function placeWindows() {
  const scale = getScale();
  const insets = getInsets();
  const place = getCharacterPlace();
  const height = CHARACTER_HEIGHT * getZoom();
  // From the bottom of the page to the edge of the bubble at the character
  const edge = place.isBelow ? place.bottom + 4 : place.bottom + height - 4;
  const room =
    (place.isBelow
      ? edge - insets.bottom - 4
      : window.innerHeight - edge - insets.top - 4) / scale;
  const bubbleHeight = Math.round(
    Math.max(
      CHAT_WINDOW_MIN_HEIGHT,
      Math.min(room, requestedHeight || CHAT_WINDOW_MIN_HEIGHT),
    ),
  );

  root.style.right = `${place.right}px`;
  root.style.bottom = `${place.bottom}px`;
  root.style.transform = `scale(${getZoom()})`;
  // The frame is scaled around the corner it holds on to
  frame.style.transformOrigin = place.isBelow ? "top right" : "bottom right";
  frame.style.top = place.isBelow ? `${window.innerHeight - edge}px` : "";
  frame.style.bottom = place.isBelow ? "" : `${edge}px`;
  frame.style.width = `${Math.round(window.innerWidth / scale)}px`;
  frame.style.height = `${bubbleHeight}px`;
  frame.style.transform = `scale(${scale})`;
  frame.style.visibility = isShown ? "visible" : "hidden";
  onBubbleTail?.(getTail());
  onBubbleBelow?.(place.isBelow);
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
  const { color } = getBubbleAppearance(state.settings, isSystemDark());

  document.documentElement.dataset.color = color;
  // Without a background the other app shows through
  document.documentElement.toggleAttribute("data-compact", !!compact);

  // The button that closes the bubble is only there if that does something
  if (frame.contentDocument) {
    frame.contentDocument.documentElement.dataset.overlay = state.settings
      .showOverApps
      ? "on"
      : "off";
  }
  // Light symbols in the status bar on the dark design
  SystemBars.setStyle({
    style: color === "darkgray" ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
  }).catch(nothing);
  placeWindows();
  applyFont();
  onStateChanged?.(state);
}

/**
 * Links leave the app and open in the browser
 */
function openLinksOutside(page: Document) {
  page.addEventListener(
    "click",
    (event) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      const url = link?.getAttribute("href") || "";

      if (/^https?:/i.test(url)) {
        event.preventDefault();
        openExternal(url).catch(nothing);
      }
    },
    true,
  );
}

// WindowPortal.tsx opens a window without an address for the bubble
const originalOpen = window.open.bind(window);

window.open = (url, target, features) => {
  if (url) {
    if (/^https?:/i.test(String(url))) {
      openExternal(String(url)).catch(nothing);
      return null;
    }

    return originalOpen(url, target, features);
  }

  isShown = true;
  placeWindows();
  // The container is only put into the frame after this call
  setTimeout(applyFont);

  return frame.contentWindow;
};

// --- Updates ---------------------------------------------------------------

function isNewer(version: string, current: string): boolean {
  const a = version.split(".").map(Number);
  const b = current.split(".").map(Number);

  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) !== (b[i] || 0)) {
      return (a[i] || 0) > (b[i] || 0);
    }
  }

  return false;
}

function setUpdateStatus(status: UpdateStatus) {
  updateStatus = status;
  onUpdateStatus?.(status);
}

/**
 * Android only installs an app when the user confirms it, so a new version is
 * shown and its download opened in the browser.
 */
async function checkForUpdates() {
  if (updateStatus?.state === "available" && downloadUrl) {
    await openExternal(downloadUrl);
    return;
  }

  setUpdateStatus({ state: "checking" });

  try {
    const response = await fetch(RELEASE_URL, {
      headers: { Accept: "application/vnd.github+json" },
    });
    const { assets } = (await response.json()) as {
      assets?: Array<{
        name: string;
        label?: string | null;
        browser_download_url?: string;
      }>;
    };
    const asset = assets?.find(({ name }) => name === DOWNLOAD_NAME);
    const version = /\d+\.\d+\.\d+/.exec(asset?.label || "")?.[0];

    if (!response.ok || !version) {
      throw new Error("No version found");
    }

    if (isNewer(version, __APP_VERSION__)) {
      // The copy with the version in its name, so the browser does not ask
      // whether it may replace an older download
      downloadUrl = (
        assets?.find(({ name }) => VERSIONED_DOWNLOAD.test(name)) || asset
      )?.browser_download_url;
      setUpdateStatus({ state: "available", version });
    } else {
      setUpdateStatus({ state: "latest", version: __APP_VERSION__ });
    }
  } catch (error) {
    console.warn("Could not look for updates", error);
    setUpdateStatus({ state: "failed" });
  }
}

// --- The interface the app has ---------------------------------------------

const api: ClippyApi = {
  platform: "android",

  // The app is the chat, so its bubble never closes. Closing it sends the
  // app to the background if the character stays on top of other apps,
  // where a tap on it brings the app back.
  toggleChatWindow: async () => {
    isBubbleOpen = !isBubbleOpen;

    if (!isBubbleOpen) {
      if (state.settings.showOverApps || compact) {
        NativeApp.minimizeApp().catch(nothing);
      }

      // Tell the interface that it is open again
      onToggleBubble?.();
    }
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
  // The microphone in the message field: the voice input of the phone
  // listens, and what it understood is added to the message
  startVoiceInput: async () => {
    isListening = true;

    const text = await listen(
      getLanguage() === "de" ? "de-DE" : "en-US",
    ).finally(() => (isListening = false));
    const field =
      frame.contentDocument?.querySelector<HTMLTextAreaElement>(".chat-input");

    if (text && field) {
      const view = frame.contentWindow as Window & typeof globalThis;
      const value = field.value.trim()
        ? `${field.value.trimEnd()} ${text}`
        : text;

      // React only notices a new value that is set like this
      Object.getOwnPropertyDescriptor(
        view.HTMLTextAreaElement.prototype,
        "value",
      )?.set?.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // Nothing stays open that would have to be closed again
    return false;
  },
  stopVoiceInput: async () => false,
  isStartedByUser: async () => true,
  getCursorOffset: async () => null,
  onClippyEvent: nothing,
  offClippyEvent: nothing,
  onToggleBubble: (callback) => (onToggleBubble = callback),
  offToggleBubble: () => (onToggleBubble = undefined),
  getBubbleTail: async () => getTail(),
  onBubbleTail: (callback) => (onBubbleTail = callback),
  offBubbleTail: () => (onBubbleTail = undefined),
  getBubbleBelow: async () => getCharacterPlace().isBelow,
  onBubbleBelow: (callback) => (onBubbleBelow = callback),
  offBubbleBelow: () => (onBubbleBelow = undefined),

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
      keyof SettingsState | undefined,
      string | undefined,
    ];

    if (!name) {
      // All settings at once, when they are reset
      setSettings({ ...(value as SettingsState) });
      return;
    }

    const newValue = part
      ? { ...(state.settings[name] as object), [part]: value }
      : value;

    setSettings(
      { ...state.settings, [name]: newValue },
      // Android asks for the permission when it is switched on
      name === "showOverApps" && value === true,
    );
  },
  openStateInEditor: resolved,

  onDebugStateChanged: nothing,
  offDebugStateChanged: nothing,
  getFullDebugState: async () => EMPTY_DEBUG_STATE,
  getDebugState: async () => undefined,
  setDebugState: resolved,
  openDebugStateInEditor: resolved,
  getDebugInfo: async () => ({
    platform: "android",
    arch: "",
    versions: {},
    checks: {},
    gpu: undefined,
  }),

  getVersions: async () => ({ clippy: __APP_VERSION__ }) as Versions,
  checkForUpdates,
  getUpdateStatus: async () => updateStatus,
  onUpdateStatus: (callback) => (onUpdateStatus = callback),
  offUpdateStatus: () => (onUpdateStatus = undefined),
  getUpdateNotice: async () => undefined,
  onUpdateNotice: nothing,
  offUpdateNotice: nothing,
  applyUpdate: resolved,

  getChatRecords: () => chats.getRecords(),
  getChatWithMessages: (id) => chats.get(id),
  writeChatWithMessages: async ({ chat, messages }) => {
    if (messages.length === 0) {
      return undefined;
    }

    // The name is only changed by setName(). What the interface sends can be
    // older than that.
    const stored = (await chats.get(chat.id))?.chat;
    const {
      name = undefined,
      nameSource = undefined,
      nameCheckedAt = undefined,
    } = (!isNameOutdated(stored, chat) && stored) || {};
    const named = withName(
      { ...chat, name, nameSource, nameCheckedAt },
      messages,
    );

    await chats.put({ chat: named, messages });

    if (needsModelName(named, messages)) {
      updateChatName(named.id);
    }

    return named;
  },
  renameChat: (id, name) => setName(id, { name, nameSource: "user" }),
  updateChatNames: async () => {
    const records = Object.values(await chats.getRecords())
      .filter(({ nameSource }) => nameSource !== "user")
      .sort((a, b) => b.updatedAt - a.updatedAt);
    let count = 0;

    // It may work again by now
    nameFailures = 0;

    for (const { id } of records) {
      const chat = await chats.get(id);

      if (chat && needsModelName(chat.chat, chat.messages)) {
        updateChatName(id);

        if (++count >= MAX_CHATS_NAMED_AT_ONCE) {
          return;
        }
      }
    }
  },
  onChatRecordChanged: (callback) => (onChatRecordChanged = callback),
  offChatRecordChanged: () => (onChatRecordChanged = undefined),
  exportChat: async (id) => {
    const chat = await chats.get(id);

    if (!chat) {
      return false;
    }

    try {
      // Hands the text to another app: notes, mail, a cloud drive
      await Share.share({
        title: chat.chat.name || "Clippy",
        text: formatChat(chat, getLanguage()),
      });

      return true;
    } catch {
      // Closed without choosing an app
      return false;
    }
  },
  deleteChat: (id) => chats.delete(id),
  deleteAllChats: () => chats.clear(),
  onNewChat: nothing,
  offNewChat: nothing,

  cloudPrompt: async (request, onChunk) => {
    const result = await engine.prompt(request, onChunk);

    if (!result.ok && !result.aborted) {
      throw new Error(result.error || "The request failed.");
    }

    return {
      text: result.text,
      provider: result.provider,
      model: result.model,
      aborted: !!result.aborted,
    };
  },
  cloudAbort: async (requestUUID) => engine.abort(requestUUID),
  setCloudApiKey: async (provider, apiKey) => {
    const trimmed = (apiKey || "").trim();

    if (!trimmed) {
      await api.clearCloudApiKey(provider);
      return { ok: false, persisted: false };
    }

    let persisted = true;

    try {
      // Encrypted with a key that never leaves the key store of Android
      await SecureStorage.set(getKeyName(provider), trimmed);
    } catch (error) {
      // Then it is only kept until the app is closed
      console.warn(`Could not store the key for ${provider}`, error);
      persisted = false;
    }

    engine.setApiKey(provider, trimmed);

    if (provider === "gemini") {
      localStorage.removeItem(UNAVAILABLE_KEY);
    }

    setSettings(state.settings);

    return { ok: true, persisted };
  },
  clearCloudApiKey: async (provider) => {
    await SecureStorage.remove(getKeyName(provider)).catch(nothing);
    engine.setApiKey(provider, undefined);
    setSettings(state.settings);
  },
  listCloudModels: (provider) => engine.listModels(provider),
};

window.clippy = api;

// The voice input of the phone lies over the app, which stays visible below
let isListening = false;

/**
 * Bring the page back once it has been laid out for the way it was opened
 */
function showPage() {
  requestAnimationFrame(() => {
    document.body.style.opacity = "";
  });
}

/**
 * The back button of Android: from the settings or the history to the chat,
 * from the chat out of the app
 */
function handleBackButton() {
  NativeApp.addListener("backButton", () => {
    const isChat = !!frame.contentDocument?.querySelector(".chat-input");

    if (isShown && !isChat && onSetBubbleView) {
      onSetBubbleView("chat");
    } else {
      NativeApp.minimizeApp().catch(nothing);
    }
  }).catch(nothing);
  // Back in the app, for example from the settings of Android
  NativeApp.addListener("resume", () => {
    updateOverlay();
    showPage();
  }).catch(nothing);
  // Android shows the last picture of the page for a moment when the app
  // comes back. With the character somewhere else by then, the bubble would
  // flash up at its old place. So the page is empty while it is away.
  NativeApp.addListener("pause", () => {
    if (!isListening) {
      document.body.style.opacity = "0";
    }
  }).catch(nothing);
}

/**
 * Render the interface as soon as the stored settings, chats and keys are
 * known and the frame of the bubble can be used
 */
export function start(render: () => Promise<void>) {
  const run = async () => {
    await loadApiKeys();
    await chats.open().catch((error) => {
      console.warn("Could not open the stored chats", error);
    });

    state = {
      settings: withKeyState({
        ...DEFAULT_SETTINGS,
        // Held closer to the eyes than a monitor, but read without glasses
        defaultFontSize: 15,
        language: navigator.language.startsWith("de") ? "de" : "en",
        ...readJson<Partial<SettingsState>>(SETTINGS_KEY, {}),
      }),
    };

    const view = frame.contentWindow as Window & typeof globalThis;

    view.focus = nothing;
    openLinksOutside(document);
    openLinksOutside(view.document);
    window.addEventListener("resize", placeWindows);
    window.visualViewport?.addEventListener("resize", placeWindows);
    handleBackButton();
    onSystemDarkKnown((isDark) => {
      if (isDark !== isSystemDark()) {
        setSystemDark(isDark);
        applySettings();
      }
    });
    const open = (how: OpenedAs) => {
      compact = how.compact ? how : undefined;
      applySettings();
    };

    onOpened(open);
    // For tests in a browser, where no character floats over other apps
    Object.assign(window, { clippyOpen: open });
    // A browser tells this itself
    window
      .matchMedia?.("(prefers-color-scheme: dark)")
      .addEventListener?.("change", () => setTimeout(applySettings));
    // A tap next to the bubble puts it away again
    document.addEventListener("click", (event) => {
      if (compact && !root.contains(event.target as Node)) {
        NativeApp.minimizeApp().catch(nothing);
      }
    });
    applySettings();
    updateOverlay();
    await render();
    // The interface has registered for changes by now
    applySettings();
  };

  if (document.readyState === "complete") {
    run();
  } else {
    window.addEventListener("load", run, { once: true });
  }
}
