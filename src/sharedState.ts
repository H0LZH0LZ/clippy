export type DefaultFont =
  | "System Default"
  | "Tahoma"
  | "Trebuchet MS"
  | "Raleway";
// In the order they are offered in the settings
export const FONTS: DefaultFont[] = [
  "System Default",
  "Tahoma",
  "Trebuchet MS",
  "Raleway",
];
export type DefaultFontSize = number;

import type { Language } from "./i18n";
import { AUTO_MODEL } from "./models";

export type ChatProvider = "claude" | "gemini" | "openai";
export const PROVIDERS: ChatProvider[] = ["claude", "gemini", "openai"];
// manual: always the selected provider. auto: picked per message.
export type ProviderMode = "manual" | "auto";
// Seconds between two animations the character plays by itself, from the left to
// the right end of the slider. 0 is never, the longest pause of all.
export const ANIMATION_PAUSES = [6, 10, 20, 40, 60, 120, 180, 300, 600, 900, 0];
// What earlier versions offered instead
const OLD_ANIMATION_FREQUENCIES: Record<string, number> = {
  rare: 180,
  medium: 60,
  often: 6,
};
export type BubbleColor = "yellow" | "white" | "darkgray";
export const BUBBLE_COLORS: BubbleColor[] = ["yellow", "white", "darkgray"];
// "system" is white or dark, like the design of the system
export type BubbleColorChoice = BubbleColor | "system";
export const BUBBLE_COLOR_CHOICES: BubbleColorChoice[] = [
  "yellow",
  "system",
  "white",
  "darkgray",
];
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
  // A model id, or AUTO_MODEL for the recommended one
  claudeModel?: string;
  // Used for programming when the choice is automatic
  claudeCodeModel?: string;
  // Off: programming is answered like any other demanding question
  useClaudeCode?: boolean;
  // Questions about something current open a Google search in the browser
  useWebSearch?: boolean;
  geminiModel?: string;
  openaiModel?: string;
  // The models saved by earlier versions have been turned into AUTO_MODEL
  hasAutoModels?: boolean;
  systemPrompt?: string;
  // Maintained by the main process. The keys themselves never reach the renderer.
  hasClaudeKey?: boolean;
  hasGeminiKey?: boolean;
  hasOpenaiKey?: boolean;
  clippyAlwaysOnTop?: boolean;
  chatAlwaysOnTop?: boolean;
  alwaysOpenChat?: boolean;
  // Android: show the character on top of other apps while the app is not
  // on screen
  showOverApps?: boolean;
  // Read every new answer aloud
  readAloud?: boolean;
  // Hide while another program fills the screen, only on Windows
  hideOnFullscreen?: boolean;
  // Language of the interface. Set from the system language on first start.
  language?: Language;
  bubbleColor?: BubbleColorChoice;
  // How see-through the bubble is, in percent and per color. 0 is solid.
  // Colors that are missing here use their default.
  bubbleTransparencies?: Partial<Record<BubbleColor, number>>;
  // Start the app when the user signs in to the computer
  openAtLogin?: boolean;
  // Pin the character to the bottom right corner so it cannot be moved away.
  // When off it still starts there, but stays wherever it is dragged.
  lockBottomRight?: boolean;
  // See ANIMATION_PAUSES
  animationPause?: number;
  // Size of the character, 1 is the original size
  clippyZoom?: number;
  defaultFont: DefaultFont;
  defaultFontSize: number;
  // Look for new versions regularly
  autoUpdate?: boolean;
}

export const MIN_CLIPPY_ZOOM = 0.5;
export const MAX_CLIPPY_ZOOM = 1.5;
// The steps of the menu and the mouse wheel. The slider in the settings is
// finer.
export const CLIPPY_ZOOM_LEVELS = [
  0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5,
];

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

export const PROVIDER_LABELS: Record<ChatProvider, string> = {
  claude: "Claude",
  gemini: "Gemini",
  openai: "ChatGPT",
};

const PROVIDER_COMPANIES: Record<ChatProvider, string> = {
  claude: "Anthropic",
  gemini: "Google",
  openai: "OpenAI",
};

/**
 * Who wrote an answer: the company and its model. The names of the models
 * already contain the one of the product, as in "Google · Gemini 3.5 Flash".
 */
export function getAnswerSource(
  provider: string | undefined,
  model: string | undefined,
): string | undefined {
  const known = PROVIDERS.find((entry) => entry === provider);

  if (!known) {
    return undefined;
  }

  return `${PROVIDER_COMPANIES[known]} · ${model || PROVIDER_LABELS[known]}`;
}

export const DEFAULT_SETTINGS: SettingsState = {
  providerMode: "manual",
  claudeModel: AUTO_MODEL,
  claudeCodeModel: AUTO_MODEL,
  useClaudeCode: true,
  useWebSearch: true,
  geminiModel: AUTO_MODEL,
  openaiModel: AUTO_MODEL,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  clippyAlwaysOnTop: true,
  chatAlwaysOnTop: true,
  alwaysOpenChat: true,
  readAloud: false,
  hideOnFullscreen: true,
  bubbleColor: "yellow",
  bubbleTransparencies: {},
  openAtLogin: true,
  lockBottomRight: false,
  clippyZoom: 1,
  animationPause: 60,
  defaultFont: "System Default",
  defaultFontSize: 12,
  autoUpdate: true,
};

export const EMPTY_SHARED_STATE: SharedState = {
  settings: {
    ...DEFAULT_SETTINGS,
  },
};

/**
 * The pause in the settings, also in those of earlier versions
 */
export function getAnimationPause(settings: SettingsState): number {
  const { animationPause } = settings;

  if (animationPause !== undefined) {
    return ANIMATION_PAUSES.includes(animationPause)
      ? animationPause
      : DEFAULT_SETTINGS.animationPause!;
  }

  const { animationFrequency = "" } = settings as {
    animationFrequency?: string;
  };

  return (
    OLD_ANIMATION_FREQUENCIES[animationFrequency] ??
    DEFAULT_SETTINGS.animationPause!
  );
}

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
export function getBubbleAppearance(
  settings: SettingsState,
  // Only known where there is a screen, see system-theme.ts
  isSystemDark = false,
): {
  color: BubbleColor;
  transparency: number;
} {
  const color =
    settings.bubbleColor === "system"
      ? isSystemDark
        ? "darkgray"
        : "white"
      : BUBBLE_COLORS.find((option) => option === settings.bubbleColor) ||
        "yellow";
  const saved = settings.bubbleTransparencies?.[color];

  return {
    color,
    transparency:
      typeof saved === "number" && Number.isFinite(saved)
        ? Math.min(MAX_BUBBLE_TRANSPARENCY, Math.max(0, saved))
        : DEFAULT_BUBBLE_TRANSPARENCIES[color],
  };
}

/**
 * The size of the character, 1 is the original size
 */
export function getClippyZoom(settings: SettingsState): number {
  const { clippyZoom } = settings;

  return typeof clippyZoom === "number" && Number.isFinite(clippyZoom)
    ? Math.min(MAX_CLIPPY_ZOOM, Math.max(MIN_CLIPPY_ZOOM, clippyZoom))
    : 1;
}

// The speech bubble is never lower than this, in pixels. An empty chat needs
// a little more, so its height follows from its content.
export const CHAT_WINDOW_MIN_HEIGHT = 90;
