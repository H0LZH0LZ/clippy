export type DefaultFont =
  | "System Default"
  | "Tahoma"
  | "Trebuchet MS"
  | "Pixelated MS Sans Serif"
  | "Raleway";
// In the order they are offered in the settings
export const FONTS: DefaultFont[] = [
  "System Default",
  "Tahoma",
  "Trebuchet MS",
  "Pixelated MS Sans Serif",
  "Raleway",
];
export type DefaultFontSize = number;

import type { Language } from "./i18n";

export type ChatProvider = "claude" | "gemini" | "openai";
export const PROVIDERS: ChatProvider[] = ["claude", "gemini", "openai"];
// manual: always the selected provider. auto: picked per message.
export type ProviderMode = "manual" | "auto";
export type AnimationFrequency = "rare" | "medium" | "often";
export const ANIMATION_FREQUENCIES: AnimationFrequency[] = [
  "rare",
  "medium",
  "often",
];
export type BubbleColor = "yellow" | "white" | "darkgray";
export const BUBBLE_COLORS: BubbleColor[] = ["yellow", "white", "darkgray"];
export const MAX_BUBBLE_TRANSPARENCY = 90;
// The dark bubble looks like a Rainmeter skin with this transparency
const DEFAULT_BUBBLE_TRANSPARENCIES: Record<BubbleColor, number> = {
  yellow: 0,
  white: 0,
  darkgray: 30,
};

export interface SettingsState {
  // Which hosted model answers. Undefined until the first key has been saved.
  provider?: ChatProvider;
  providerMode?: ProviderMode;
  claudeModel?: string;
  // Used for programming when the choice is automatic
  claudeCodeModel?: string;
  // Off: programming is answered like any other demanding question
  useClaudeCode?: boolean;
  // Gemini may search the web, only as long as it is free
  useWebSearch?: boolean;
  geminiModel?: string;
  openaiModel?: string;
  systemPrompt?: string;
  // Maintained by the main process. The keys themselves never reach the renderer.
  hasClaudeKey?: boolean;
  hasGeminiKey?: boolean;
  hasOpenaiKey?: boolean;
  clippyAlwaysOnTop?: boolean;
  chatAlwaysOnTop?: boolean;
  alwaysOpenChat?: boolean;
  // Language of the interface. Set from the system language on first start.
  language?: Language;
  bubbleColor?: BubbleColor;
  // How see-through the bubble is, in percent and per color. 0 is solid.
  // Colors that are missing here use their default.
  bubbleTransparencies?: Partial<Record<BubbleColor, number>>;
  // Start the app when the user signs in to the computer
  openAtLogin?: boolean;
  // Pin the character to the bottom right corner so it cannot be moved away.
  // When off it still starts there, but stays wherever it is dragged.
  lockBottomRight?: boolean;
  // How often the character moves by itself
  animationFrequency?: AnimationFrequency;
  // Size of the character, 1 is the original size
  clippyZoom?: number;
  defaultFont: DefaultFont;
  defaultFontSize: number;
  disableAutoUpdate?: boolean;
}

export const CLIPPY_ZOOM_LEVELS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export interface SharedState {
  settings: SettingsState;
}

export const ANIMATION_PROMPT = `Start your response with one of the following keywords matching the users request: [LIST OF ANIMATIONS]. Use only one of the keywords for each response. Use it only at the beginning of your response. Always start with one.`;
export const DEFAULT_SYSTEM_PROMPT = `You are the assistant inside the Clippy desktop app. Your answers are shown in a small speech bubble, so keep them short and to the point unless the user asks for detail. ${ANIMATION_PROMPT}`;

// The default prompt in every language of the interface
const DEFAULT_SYSTEM_PROMPTS: Record<Language, string> = {
  en: DEFAULT_SYSTEM_PROMPT,
  de: `Du bist der Assistent in der Desktop-App Clippy. Deine Antworten erscheinen in einer kleinen Sprechblase, halte sie also kurz und auf den Punkt, außer es wird nach Einzelheiten gefragt. Beginne jede Antwort mit einem der folgenden Stichwörter, das zur Anfrage passt: [LIST OF ANIMATIONS]. Verwende pro Antwort nur ein Stichwort und nur ganz am Anfang. Beginne immer mit einem Stichwort.`,
};

export function getDefaultSystemPrompt(language: Language | undefined): string {
  return DEFAULT_SYSTEM_PROMPTS[language || "en"] || DEFAULT_SYSTEM_PROMPT;
}

/**
 * The system prompt to show and send. An unchanged default follows the
 * language of the interface, a customized prompt stays as it is.
 */
export function getActiveSystemPrompt(settings: SettingsState): string {
  const { systemPrompt, language } = settings;

  if (
    !systemPrompt ||
    Object.values(DEFAULT_SYSTEM_PROMPTS).includes(systemPrompt)
  ) {
    return getDefaultSystemPrompt(language);
  }

  return systemPrompt;
}

export const DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5";
export const DEFAULT_CLAUDE_CODE_MODEL = "claude-opus-5-6";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export const DEFAULT_OPENAI_MODEL = "gpt-6-luna";
// The Gemini models that may search the web without a paid plan
export const FREE_SEARCH_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

export const PROVIDER_LABELS: Record<ChatProvider, string> = {
  claude: "Claude",
  gemini: "Gemini",
  openai: "ChatGPT",
};

export const DEFAULT_SETTINGS: SettingsState = {
  providerMode: "manual",
  claudeModel: DEFAULT_CLAUDE_MODEL,
  claudeCodeModel: DEFAULT_CLAUDE_CODE_MODEL,
  useClaudeCode: true,
  useWebSearch: true,
  geminiModel: DEFAULT_GEMINI_MODEL,
  openaiModel: DEFAULT_OPENAI_MODEL,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  clippyAlwaysOnTop: true,
  chatAlwaysOnTop: true,
  alwaysOpenChat: true,
  bubbleColor: "yellow",
  bubbleTransparencies: {},
  openAtLogin: true,
  lockBottomRight: false,
  clippyZoom: 1,
  animationFrequency: "medium",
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
 * The providers that have a key, in the order they are offered
 */
export function getConnectedProviders(settings: SettingsState): ChatProvider[] {
  const hasKey: Record<ChatProvider, boolean> = {
    claude: !!settings.hasClaudeKey,
    gemini: !!settings.hasGeminiKey,
    openai: !!settings.hasOpenaiKey,
  };

  return PROVIDERS.filter((provider) => hasKey[provider]);
}

/**
 * The provider that will answer: the selected one if it has a key, otherwise
 * whichever provider has one. Undefined when no key has been saved yet.
 */
export function getActiveProvider(
  settings: SettingsState,
): ChatProvider | undefined {
  const connected = getConnectedProviders(settings);

  return (
    connected.find((provider) => provider === settings.provider) || connected[0]
  );
}

/**
 * Automatic choice needs at least two providers. With only one key it behaves
 * like the manual mode.
 */
export function isAutoModeActive(settings: SettingsState): boolean {
  return (
    settings.providerMode === "auto" &&
    getConnectedProviders(settings).length > 1
  );
}

/**
 * The color of the speech bubble and how see-through it is in this color
 */
export function getBubbleAppearance(settings: SettingsState): {
  color: BubbleColor;
  transparency: number;
} {
  const color =
    BUBBLE_COLORS.find((option) => option === settings.bubbleColor) || "yellow";
  const saved = settings.bubbleTransparencies?.[color];

  return {
    color,
    transparency:
      typeof saved === "number" && Number.isFinite(saved)
        ? Math.min(MAX_BUBBLE_TRANSPARENCY, Math.max(0, saved))
        : DEFAULT_BUBBLE_TRANSPARENCIES[color],
  };
}
