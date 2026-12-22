export type DefaultFont =
  | "System Default"
  | "Tahoma"
  | "Pixelated MS Sans Serif"
  | "Raleway";
// In the order they are offered in the settings
export const FONTS: DefaultFont[] = [
  "System Default",
  "Tahoma",
  "Pixelated MS Sans Serif",
  "Raleway",
];
export type DefaultFontSize = number;

import type { Language } from "./i18n";

export type ChatProvider = "claude" | "gemini";
// manual: always the selected provider. auto: picked per message.
export type ProviderMode = "manual" | "auto";
export type BubbleColor = "yellow" | "white" | "darkgray";
export const BUBBLE_COLORS: BubbleColor[] = ["yellow", "white", "darkgray"];
export const MAX_BUBBLE_TRANSPARENCY = 90;

export interface SettingsState {
  // Which hosted model answers. Undefined until the first key has been saved.
  provider?: ChatProvider;
  providerMode?: ProviderMode;
  claudeModel?: string;
  geminiModel?: string;
  systemPrompt?: string;
  // Maintained by the main process. The keys themselves never reach the renderer.
  hasClaudeKey?: boolean;
  hasGeminiKey?: boolean;
  clippyAlwaysOnTop?: boolean;
  chatAlwaysOnTop?: boolean;
  alwaysOpenChat?: boolean;
  // Language of the interface. Set from the system language on first start.
  language?: Language;
  bubbleColor?: BubbleColor;
  // How see-through the bubble is, in percent, for every color. 0 is solid.
  bubbleTransparency?: number;
  // Start the app when the user signs in to the computer
  openAtLogin?: boolean;
  // Pin the character to the bottom right corner so it cannot be moved away.
  // When off it still starts there, but stays wherever it is dragged.
  lockBottomRight?: boolean;
  defaultFont: DefaultFont;
  defaultFontSize: number;
  disableAutoUpdate?: boolean;
}

export interface SharedState {
  settings: SettingsState;
}

export const ANIMATION_PROMPT = `Start your response with one of the following keywords matching the users request: [LIST OF ANIMATIONS]. Use only one of the keywords for each response. Use it only at the beginning of your response. Always start with one.`;
export const DEFAULT_SYSTEM_PROMPT = `You are the assistant inside the Clippy desktop app. Your answers are shown in a small speech bubble, so keep them short and to the point unless the user asks for detail. ${ANIMATION_PROMPT}`;

export const DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export const PROVIDER_LABELS: Record<ChatProvider, string> = {
  claude: "Claude",
  gemini: "Gemini",
};

export const DEFAULT_SETTINGS: SettingsState = {
  providerMode: "manual",
  claudeModel: DEFAULT_CLAUDE_MODEL,
  geminiModel: DEFAULT_GEMINI_MODEL,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  clippyAlwaysOnTop: true,
  chatAlwaysOnTop: true,
  alwaysOpenChat: true,
  bubbleColor: "yellow",
  bubbleTransparency: 15,
  openAtLogin: true,
  lockBottomRight: false,
  defaultFont: "System Default",
  defaultFontSize: 12,
  // This build is not published through the upstream update feed
  disableAutoUpdate: true,
};

export const EMPTY_SHARED_STATE: SharedState = {
  settings: {
    ...DEFAULT_SETTINGS,
  },
};

/**
 * The provider that will answer: the selected one if it has a key, otherwise
 * whichever provider has one. Undefined when no key has been saved yet.
 */
export function getActiveProvider(
  settings: SettingsState,
): ChatProvider | undefined {
  const hasKey: Record<ChatProvider, boolean> = {
    claude: !!settings.hasClaudeKey,
    gemini: !!settings.hasGeminiKey,
  };

  if (settings.provider && hasKey[settings.provider]) {
    return settings.provider;
  }

  if (hasKey.claude) return "claude";
  if (hasKey.gemini) return "gemini";

  return undefined;
}

/**
 * Automatic choice needs both providers. With only one key it behaves like
 * the manual mode.
 */
export function isAutoModeActive(settings: SettingsState): boolean {
  return (
    settings.providerMode === "auto" &&
    !!settings.hasClaudeKey &&
    !!settings.hasGeminiKey
  );
}
