import { ChatProvider, SharedState } from "../sharedState";
import {
  ChatRecord,
  ChatWithMessages,
  ClippyDebugInfo,
  CloudKeyResult,
  CloudModelsResult,
  CloudPromptRequest,
  UpdateNotice,
  UpdateStatus,
  Versions,
} from "../types/interfaces";
import { DebugState } from "../debugState";

import type { BubbleView } from "./contexts/BubbleViewContext";
import type { ClippyEvent } from "../clippy-events";

export type ClippyApi = {
  // Only set where the app does not run on a computer
  platform?: "android";
  // Window
  toggleChatWindow: () => Promise<void>;
  minimizeChatWindow: () => Promise<void>;
  maximizeChatWindow: () => Promise<void>;
  resizeChatWindow: (height: number) => Promise<void>;
  onSetBubbleView: (callback: (bubbleView: BubbleView) => void) => void;
  offSetBubbleView: () => void;
  popupAppMenu: () => void;
  startVoiceInput: () => Promise<boolean>;
  // True if voice typing was open
  stopVoiceInput: () => Promise<boolean>;
  isStartedByUser: () => Promise<boolean>;
  getCursorOffset: () => Promise<{ x: number; y: number } | null>;
  onClippyEvent: (callback: (event: ClippyEvent) => void) => void;
  offClippyEvent: () => void;
  onToggleBubble: (callback: () => void) => void;
  offToggleBubble: () => void;
  getBubbleTail: () => Promise<number>;
  onBubbleTail: (callback: (tail: number) => void) => void;
  offBubbleTail: () => void;
  // True if the bubble is below the character instead of above it
  getBubbleBelow: () => Promise<boolean>;
  onBubbleBelow: (callback: (isBelow: boolean) => void) => void;
  offBubbleBelow: () => void;
  // State
  offStateChanged: () => void;
  onStateChanged: (callback: (state: SharedState) => void) => void;
  getFullState: () => Promise<SharedState>;
  getState: (key: string) => Promise<any>;
  setState: (key: string, value: any) => Promise<void>;
  openStateInEditor: () => Promise<void>;
  // Debug
  offDebugStateChanged: () => void;
  onDebugStateChanged: (callback: (state: DebugState) => void) => void;
  getFullDebugState: () => Promise<DebugState>;
  getDebugState: (key: string) => Promise<any>;
  setDebugState: (key: string, value: any) => Promise<void>;
  openDebugStateInEditor: () => Promise<void>;
  getDebugInfo(): Promise<ClippyDebugInfo>;
  // App
  getVersions: () => Promise<Versions>;
  checkForUpdates: () => Promise<void>;
  getUpdateStatus: () => Promise<UpdateStatus | undefined>;
  onUpdateStatus: (callback: (status: UpdateStatus) => void) => void;
  offUpdateStatus: () => void;
  getUpdateNotice: () => Promise<UpdateNotice | undefined>;
  onUpdateNotice: (callback: (notice: UpdateNotice) => void) => void;
  offUpdateNotice: () => void;
  applyUpdate: () => Promise<void>;
  // Chats
  getChatRecords: () => Promise<Record<string, ChatRecord>>;
  getChatWithMessages: (chatId: string) => Promise<ChatWithMessages | null>;
  // Returns the record with its name
  writeChatWithMessages: (
    chatWithMessages: ChatWithMessages,
  ) => Promise<ChatRecord | undefined>;
  renameChat: (chatId: string, name: string) => Promise<void>;
  // Let a model name the chats that need it
  updateChatNames: () => Promise<void>;
  onChatRecordChanged: (callback: (chat: ChatRecord) => void) => void;
  offChatRecordChanged: () => void;
  // True if the user has chosen a file
  exportChat: (chatId: string) => Promise<boolean>;
  deleteChat: (chatId: string) => Promise<void>;
  deleteAllChats: () => Promise<void>;
  onNewChat: (callback: () => void) => void;
  offNewChat: () => void;
  // Cloud providers
  cloudPrompt: (
    request: CloudPromptRequest,
    onChunk: (text: string) => void,
  ) => Promise<{
    // The whole answer, also when chunks came too late
    text?: string;
    provider?: "claude" | "gemini" | "openai";
    model?: string;
    // The user stopped the answer
    aborted?: boolean;
  }>;
  cloudAbort: (requestUUID: string) => Promise<void>;
  setCloudApiKey: (
    provider: ChatProvider,
    apiKey: string,
  ) => Promise<CloudKeyResult>;
  clearCloudApiKey: (provider: ChatProvider) => Promise<void>;
  listCloudModels: (provider: ChatProvider) => Promise<CloudModelsResult>;
};

declare global {
  interface Window {
    clippy: ClippyApi;
  }
}

export const clippyApi = window["clippy"];

// The app for phones: no windows, no start with the system, no tray
export const IS_ANDROID_APP = clippyApi?.platform === "android";
