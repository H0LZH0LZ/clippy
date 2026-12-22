export interface MessageRecord {
  // HTML from Google that has to be shown along with an answer from its search
  searchSuggestions?: string;
  id: string;
  content?: string;
  sender: "user" | "clippy";
  createdAt: number;
  // Which provider wrote an answer ("claude", "gemini" or "openai")
  provider?: string;
  // The model that wrote it, as shown to the user
  model?: string;
}

export interface ChatRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  preview: string;
}

export interface ChatWithMessages {
  chat: ChatRecord;
  messages: MessageRecord[];
}

export type ChatRecordsState = Record<string, ChatRecord>;

export interface Versions extends NodeJS.ProcessVersions {
  clippy: string;
  electron: string;
  chromium: string;
}

export type NestedRecord<T> = {
  [key: string]: T | NestedRecord<T>;
};

export interface ClippyDebugInfo {
  platform: string;
  arch: string;
  versions: Record<string, string>;
  checks: Record<string, boolean | string>;
  gpu: unknown;
}

export interface CloudChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CloudPromptRequest {
  requestUUID: string;
  messages: CloudChatMessage[];
  systemPrompt: string;
}

export interface SearchUsage {
  // Web searches made in the period and how many of them are free
  used: number;
  limit: number;
  period: "day" | "month";
  // Google only searches for accounts with a paid plan
  needsBilling: boolean;
}

export interface CloudPromptResult {
  // HTML from Google that has to be shown along with an answer from its search
  searchSuggestions?: string;
  ok: boolean;
  // The provider that answered
  provider?: "claude" | "gemini" | "openai";
  // The model that answered, by its display name where known
  model?: string;
  aborted?: boolean;
  error?: string;
}

export interface CloudKeyResult {
  ok: boolean;
  // False when the OS offers no secure storage and the key only lives until the app quits
  persisted: boolean;
}

export interface CloudModel {
  id: string;
  label: string;
}

export interface CloudModelsResult {
  ok: boolean;
  models: CloudModel[];
  error?: string;
}
