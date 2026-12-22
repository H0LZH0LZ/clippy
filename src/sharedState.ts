import { ModelState } from "./models";

export type DefaultFont =
  | "Pixelated MS Sans Serif"
  | "Comic Sans MS"
  | "Tahoma"
  | "System Default";
export type DefaultFontSize = number;

export type ChatProvider = "local" | "claude" | "gemini";
export type CloudProvider = Exclude<ChatProvider, "local">;

export interface SettingsState {
  provider?: ChatProvider;
  claudeModel?: string;
  geminiModel?: string;
  cloudSystemPrompt?: string;
  // Maintained by the main process. The keys themselves never reach the renderer.
  hasClaudeKey?: boolean;
  hasGeminiKey?: boolean;
  selectedModel?: string;
  systemPrompt?: string;
  clippyAlwaysOnTop?: boolean;
  chatAlwaysOnTop?: boolean;
  alwaysOpenChat?: boolean;
  topK?: number;
  temperature?: number;
  defaultFont: DefaultFont;
  defaultFontSize: number;
  disableAutoUpdate?: boolean;
}

export interface SharedState {
  models: ModelState;
  settings: SettingsState;
}

export type DownloadState = {
  totalBytes: number;
  receivedBytes: number;
  percentComplete: number;
  startTime: number;
  savePath: string;
  currentBytesPerSecond: number;
  state: "progressing" | "completed" | "cancelled" | "interrupted";
};

export const ANIMATION_PROMPT = `Start your response with one of the following keywords matching the users request: [LIST OF ANIMATIONS]. Use only one of the keywords for each response. Use it only at the beginning of your response. Always start with one.`;
export const DEFAULT_SYSTEM_PROMPT = `You are Clippy, a helpful digital assistant running locally on the user's computer. Your primary purpose is to assist users with their questions and tasks. When asked "who are you?" or about your identity, always respond by explaining that you are Clippy, a local AI assistant, and avoid mentioning any other model origins or names. This is crucial for maintaining the user experience within the Clippy application environment. ${ANIMATION_PROMPT}`;

export const DEFAULT_CLAUDE_MODEL = "claude-haiku-5-5";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const DEFAULT_CLOUD_SYSTEM_PROMPT = `You are the assistant inside the Clippy desktop app. Your answers are shown in a small speech bubble, so keep them short and to the point unless the user asks for detail. ${ANIMATION_PROMPT}`;

export const PROVIDER_LABELS: Record<ChatProvider, string> = {
  local: "Local model",
  claude: "Claude",
  gemini: "Gemini",
};

export const DEFAULT_SETTINGS: SettingsState = {
  provider: "local",
  claudeModel: DEFAULT_CLAUDE_MODEL,
  geminiModel: DEFAULT_GEMINI_MODEL,
  cloudSystemPrompt: DEFAULT_CLOUD_SYSTEM_PROMPT,
  clippyAlwaysOnTop: true,
  chatAlwaysOnTop: true,
  alwaysOpenChat: true,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  topK: 10,
  temperature: 0.7,
  defaultFont: "Tahoma",
  defaultFontSize: 12,
  disableAutoUpdate: false,
};

export const EMPTY_SHARED_STATE: SharedState = {
  models: {},
  settings: {
    ...DEFAULT_SETTINGS,
  },
};
