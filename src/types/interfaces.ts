export interface MessageRecord {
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
  // The first question
  preview: string;
  name?: string;
  // Only a name by the user is never replaced
  nameSource?: "rule" | "model" | "user";
  // How many messages there were when a model last looked at the name
  nameCheckedAt?: number;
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

export interface CloudPromptResult {
  // The whole answer. The chunks are only for showing it as it is written: the
  // last ones can arrive after this result and would be lost.
  text?: string;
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

/**
 * A new version of the app: already downloaded, or only available
 */
export interface UpdateNotice {
  kind: "ready" | "available";
  version?: string;
}

/**
 * What the last look for a new version has found
 */
export interface UpdateStatus {
  state:
    | "checking"
    | "latest"
    | "downloading"
    | "ready"
    | "available"
    | "failed";
  // The version that is available, or the one in use if it is the latest
  version?: string;
}
