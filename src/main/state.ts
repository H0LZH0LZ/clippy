import Store from "electron-store";

import {
  applyClippyZoom,
  dockMainWindow,
  getChatWindow,
  getMainWindow,
  setFont,
  setFontSize,
} from "./windows";
import { IpcMessages } from "../ipc-messages";
import {
  BUBBLE_COLOR_CHOICES,
  DEFAULT_SETTINGS,
  FONTS,
  EMPTY_SHARED_STATE,
  SettingsState,
  SharedState,
  getActiveProvider,
  getAnimationPause,
} from "../sharedState";
import { app } from "electron";
import { applyOpenAtLogin } from "./autostart";
import { languageFromLocale } from "../i18n";
import { getCloudManager } from "./cloud";
import { updateFullscreenWatcher } from "./fullscreen";
import { AUTO_MODEL } from "../models";
import { getLogger } from "./logger";
import { setupAppMenu } from "./menu";
import { refreshTray } from "./tray";

// Left behind by versions of the app that ran local models
const LEGACY_LOCAL_PROMPT_MARKER = "running locally on the user's computer";

// Models that earlier versions selected without asking
const LEGACY_DEFAULT_MODELS = [
  "claude-haiku-5-5",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gpt-6-luna",
];

export class StateManager {
  public store = new Store<SharedState>({
    defaults: {
      ...EMPTY_SHARED_STATE,
    },
  });

  constructor() {
    this.ensureCorrectSettingsState();

    this.store.onDidAnyChange(this.onDidAnyChange);

    // Handle settings changes
    this.store.onDidChange("settings", (newValue, oldValue) => {
      this.onSettingsChange(newValue, oldValue);
    });
  }

  private ensureCorrectSettingsState() {
    const settings = this.store.get("settings");

    if (
      settings.providerMode !== "auto" &&
      settings.providerMode !== "manual"
    ) {
      settings.providerMode = DEFAULT_SETTINGS.providerMode;
    }

    // Earlier versions always saved a model, also if none had been selected.
    // What they saved on their own becomes the automatic choice, once.
    if (!settings.hasAutoModels) {
      if (LEGACY_DEFAULT_MODELS.includes(settings.claudeModel)) {
        settings.claudeModel = AUTO_MODEL;
      }

      if (LEGACY_DEFAULT_MODELS.includes(settings.geminiModel)) {
        settings.geminiModel = AUTO_MODEL;
      }

      if (LEGACY_DEFAULT_MODELS.includes(settings.openaiModel)) {
        settings.openaiModel = AUTO_MODEL;
      }

      settings.hasAutoModels = true;
    }

    // The old default told the model to present itself as a local AI,
    // which is not true for hosted models.
    if (
      !settings.systemPrompt ||
      settings.systemPrompt.includes(LEGACY_LOCAL_PROMPT_MARKER)
    ) {
      settings.systemPrompt = DEFAULT_SETTINGS.systemPrompt;
    }

    // Settings added after the first release default to on
    if (settings.openAtLogin === undefined) {
      settings.openAtLogin = DEFAULT_SETTINGS.openAtLogin;
    }

    if (settings.hideOnFullscreen === undefined) {
      settings.hideOnFullscreen = DEFAULT_SETTINGS.hideOnFullscreen;
    }

    if (settings.lockBottomRight === undefined) {
      settings.lockBottomRight = DEFAULT_SETTINGS.lockBottomRight;
    }

    // Fonts that are no longer offered fall back to the system font
    if (!FONTS.includes(settings.defaultFont)) {
      settings.defaultFont = DEFAULT_SETTINGS.defaultFont;
    }

    if (!BUBBLE_COLOR_CHOICES.includes(settings.bubbleColor)) {
      settings.bubbleColor = DEFAULT_SETTINGS.bubbleColor;
    }

    // Earlier versions had one value for all colors
    delete (settings as SettingsState & { bubbleTransparency?: number })
      .bubbleTransparency;

    if (
      !settings.bubbleTransparencies ||
      typeof settings.bubbleTransparencies !== "object"
    ) {
      settings.bubbleTransparencies = {};
    }

    settings.animationPause = getAnimationPause(settings);
    // Earlier versions had three steps instead
    delete (settings as SettingsState & { animationFrequency?: string })
      .animationFrequency;

    // First start: follow the language of the system
    if (settings.language !== "en" && settings.language !== "de") {
      settings.language = languageFromLocale(app.getLocale());
    }

    settings.hasClaudeKey = getCloudManager().hasApiKey("claude");
    settings.hasGeminiKey = getCloudManager().hasApiKey("gemini");
    settings.hasOpenaiKey = getCloudManager().hasApiKey("openai");
    settings.provider = getActiveProvider(settings) || settings.provider;

    this.store.set("settings", settings);
  }

  /**
   * Handles settings changes.
   *
   * @param newValue
   * @param oldValue
   */
  private onSettingsChange(newValue: SettingsState, oldValue?: SettingsState) {
    if (!oldValue) {
      return;
    }

    if (oldValue.clippyAlwaysOnTop !== newValue.clippyAlwaysOnTop) {
      getMainWindow()?.setAlwaysOnTop(newValue.clippyAlwaysOnTop);
    }

    if (oldValue.chatAlwaysOnTop !== newValue.chatAlwaysOnTop) {
      getChatWindow()?.setAlwaysOnTop(newValue.chatAlwaysOnTop);
    }

    if (oldValue.clippyZoom !== newValue.clippyZoom) {
      applyClippyZoom();
    }

    if (oldValue.defaultFontSize !== newValue.defaultFontSize) {
      setFontSize(newValue.defaultFontSize);
    }

    if (oldValue.defaultFont !== newValue.defaultFont) {
      setFont(newValue.defaultFont);
    }

    if (oldValue.openAtLogin !== newValue.openAtLogin) {
      applyOpenAtLogin(!!newValue.openAtLogin);
    }

    if (oldValue.hideOnFullscreen !== newValue.hideOnFullscreen) {
      updateFullscreenWatcher();
    }

    if (!oldValue.lockBottomRight && newValue.lockBottomRight) {
      dockMainWindow();
    }

    // Update the menu, which contains state
    setupAppMenu();
    refreshTray();

    // Log the settings change by getting a deep diff
    const diff = Object.keys(newValue).reduce(
      (acc, key) => {
        const typedKey = key as keyof SettingsState;
        if (newValue[typedKey] !== oldValue[typedKey]) {
          acc[typedKey] = newValue[typedKey];
        }

        return acc;
      },
      {} as Record<string, unknown>,
    );
    getLogger().info("Settings changed", diff);
  }

  /**
   * Notifies the renderer that the state has changed.
   *
   * @param newValue
   */
  public onDidAnyChange(newValue: SharedState = this.store.store) {
    getMainWindow()?.webContents.send(IpcMessages.STATE_CHANGED, newValue);
  }
}

let _stateManager: StateManager | null = null;

export function getStateManager() {
  if (!_stateManager) {
    _stateManager = new StateManager();
  }

  return _stateManager;
}
