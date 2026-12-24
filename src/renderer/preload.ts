// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts

import { contextBridge, ipcRenderer } from "electron";
import { IpcMessages } from "../ipc-messages";
import type { SharedState } from "../sharedState";

import type { ClippyApi } from "./clippyApi";
import {
  ChatRecord,
  ChatWithMessages,
  CloudPromptRequest,
  CloudPromptResult,
  UpdateNotice,
  UpdateStatus,
} from "../types/interfaces";
import type { ChatProvider } from "../sharedState";
import { DebugState } from "../debugState";
import { BubbleView } from "./contexts/BubbleViewContext";
import type { ClippyEvent } from "../clippy-events";

const clippyApi: ClippyApi = {
  // Window
  toggleChatWindow: () => ipcRenderer.invoke(IpcMessages.TOGGLE_CHAT_WINDOW),
  minimizeChatWindow: () =>
    ipcRenderer.invoke(IpcMessages.MINIMIZE_CHAT_WINDOW),
  maximizeChatWindow: () =>
    ipcRenderer.invoke(IpcMessages.MAXIMIZE_CHAT_WINDOW),
  resizeChatWindow: (height: number) =>
    ipcRenderer.invoke(IpcMessages.RESIZE_CHAT_WINDOW, height),
  onSetBubbleView(callback: (bubbleView: BubbleView) => void) {
    ipcRenderer.on(IpcMessages.SET_BUBBLE_VIEW, (_event, bubbleView) =>
      callback(bubbleView),
    );
  },
  offSetBubbleView() {
    ipcRenderer.removeAllListeners(IpcMessages.SET_BUBBLE_VIEW);
  },
  popupAppMenu: () => ipcRenderer.invoke(IpcMessages.POPUP_APP_MENU),
  startVoiceInput: () => ipcRenderer.invoke(IpcMessages.START_VOICE_INPUT),
  stopVoiceInput: () => ipcRenderer.invoke(IpcMessages.STOP_VOICE_INPUT),
  isStartedByUser: () => ipcRenderer.invoke(IpcMessages.IS_STARTED_BY_USER),
  getCursorOffset: () => ipcRenderer.invoke(IpcMessages.GET_CURSOR_OFFSET),
  onClippyEvent: (callback: (event: ClippyEvent) => void) => {
    ipcRenderer.on(IpcMessages.CLIPPY_EVENT, (_event, event: ClippyEvent) =>
      callback(event),
    );
  },
  onToggleBubble: (callback: () => void) => {
    ipcRenderer.on(IpcMessages.TOGGLE_BUBBLE, () => callback());
  },
  getBubbleTail: () => ipcRenderer.invoke(IpcMessages.GET_BUBBLE_TAIL),
  onBubbleTail: (callback: (tail: number) => void) => {
    ipcRenderer.on(IpcMessages.BUBBLE_TAIL, (_event, tail: number) =>
      callback(tail),
    );
  },
  offBubbleTail: () => {
    ipcRenderer.removeAllListeners(IpcMessages.BUBBLE_TAIL);
  },
  getBubbleBelow: () => ipcRenderer.invoke(IpcMessages.GET_BUBBLE_BELOW),
  onBubbleBelow: (callback: (isBelow: boolean) => void) => {
    ipcRenderer.on(IpcMessages.BUBBLE_BELOW, (_event, isBelow: boolean) =>
      callback(isBelow),
    );
  },
  offBubbleBelow: () => {
    ipcRenderer.removeAllListeners(IpcMessages.BUBBLE_BELOW);
  },
  offToggleBubble: () => {
    ipcRenderer.removeAllListeners(IpcMessages.TOGGLE_BUBBLE);
  },
  offClippyEvent: () => {
    ipcRenderer.removeAllListeners(IpcMessages.CLIPPY_EVENT);
  },

  // State
  getFullState: () => ipcRenderer.invoke(IpcMessages.STATE_GET_FULL),
  getState: (key: string) => ipcRenderer.invoke(IpcMessages.STATE_GET, key),
  setState: (key: string, value: any) =>
    ipcRenderer.invoke(IpcMessages.STATE_SET, key, value),
  openStateInEditor: () => ipcRenderer.invoke(IpcMessages.STATE_OPEN_IN_EDITOR),
  onStateChanged: (callback: (state: SharedState) => void) => {
    ipcRenderer.on(IpcMessages.STATE_CHANGED, (_event, state: SharedState) =>
      callback(state),
    );
  },
  offStateChanged: () => {
    ipcRenderer.removeAllListeners(IpcMessages.STATE_CHANGED);
  },

  // Debug
  getFullDebugState: () => ipcRenderer.invoke(IpcMessages.DEBUG_STATE_GET_FULL),
  getDebugState: (key: string) =>
    ipcRenderer.invoke(IpcMessages.DEBUG_STATE_GET, key),
  setDebugState: (key: string, value: any) =>
    ipcRenderer.invoke(IpcMessages.DEBUG_STATE_SET, key, value),
  openDebugStateInEditor: () =>
    ipcRenderer.invoke(IpcMessages.DEBUG_STATE_OPEN_IN_EDITOR),
  onDebugStateChanged: (callback: (state: DebugState) => void) => {
    ipcRenderer.on(
      IpcMessages.DEBUG_STATE_CHANGED,
      (_event, state: DebugState) => callback(state),
    );
  },
  offDebugStateChanged: () => {
    ipcRenderer.removeAllListeners(IpcMessages.DEBUG_STATE_CHANGED);
  },
  getDebugInfo: () => ipcRenderer.invoke(IpcMessages.DEBUG_GET_DEBUG_INFO),

  // Chats
  getChatRecords: () => ipcRenderer.invoke(IpcMessages.CHAT_GET_CHAT_RECORDS),
  getChatWithMessages: (chatId: string) =>
    ipcRenderer.invoke(IpcMessages.CHAT_GET_CHAT_WITH_MESSAGES, chatId),
  writeChatWithMessages: (chatWithMessages: ChatWithMessages) =>
    ipcRenderer.invoke(
      IpcMessages.CHAT_WRITE_CHAT_WITH_MESSAGES,
      chatWithMessages,
    ),
  renameChat: (chatId: string, name: string) =>
    ipcRenderer.invoke(IpcMessages.CHAT_RENAME_CHAT, chatId, name),
  updateChatNames: () => ipcRenderer.invoke(IpcMessages.CHAT_UPDATE_NAMES),
  onChatRecordChanged: (callback: (chat: ChatRecord) => void) => {
    ipcRenderer.on(
      IpcMessages.CHAT_RECORD_CHANGED,
      (_event, chat: ChatRecord) => callback(chat),
    );
  },
  offChatRecordChanged: () => {
    ipcRenderer.removeAllListeners(IpcMessages.CHAT_RECORD_CHANGED);
  },
  exportChat: (chatId: string) =>
    ipcRenderer.invoke(IpcMessages.CHAT_EXPORT_CHAT, chatId),
  deleteChat: (chatId: string) =>
    ipcRenderer.invoke(IpcMessages.CHAT_DELETE_CHAT, chatId),
  deleteAllChats: () => ipcRenderer.invoke(IpcMessages.CHAT_DELETE_ALL_CHATS),
  onNewChat: (callback: () => void) => {
    ipcRenderer.on(IpcMessages.CHAT_NEW_CHAT, callback);
  },
  offNewChat: () => {
    ipcRenderer.removeAllListeners(IpcMessages.CHAT_NEW_CHAT);
  },

  // App
  getVersions: () => ipcRenderer.invoke(IpcMessages.APP_GET_VERSIONS),
  checkForUpdates: () => ipcRenderer.invoke(IpcMessages.APP_CHECK_FOR_UPDATES),
  getUpdateStatus: () => ipcRenderer.invoke(IpcMessages.GET_UPDATE_STATUS),
  onUpdateStatus: (callback: (status: UpdateStatus) => void) => {
    ipcRenderer.on(IpcMessages.UPDATE_STATUS, (_event, status: UpdateStatus) =>
      callback(status),
    );
  },
  offUpdateStatus: () => {
    ipcRenderer.removeAllListeners(IpcMessages.UPDATE_STATUS);
  },
  getUpdateNotice: () => ipcRenderer.invoke(IpcMessages.GET_UPDATE_NOTICE),
  onUpdateNotice: (callback: (notice: UpdateNotice) => void) => {
    ipcRenderer.on(IpcMessages.UPDATE_NOTICE, (_event, notice: UpdateNotice) =>
      callback(notice),
    );
  },
  offUpdateNotice: () => {
    ipcRenderer.removeAllListeners(IpcMessages.UPDATE_NOTICE);
  },
  applyUpdate: () => ipcRenderer.invoke(IpcMessages.APPLY_UPDATE),

  // Cloud providers
  cloudPrompt: async (
    request: CloudPromptRequest,
    onChunk: (text: string) => void,
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      requestUUID: string,
      text: string,
    ) => {
      if (requestUUID === request.requestUUID) {
        onChunk(text);
      }
    };

    ipcRenderer.on(IpcMessages.CLOUD_CHUNK, listener);

    try {
      const result: CloudPromptResult = await ipcRenderer.invoke(
        IpcMessages.CLOUD_PROMPT,
        request,
      );

      if (!result.ok && !result.aborted) {
        throw new Error(result.error || "The request failed.");
      }

      return {
        text: result.text,
        provider: result.provider,
        model: result.model,
        aborted: !!result.aborted,
      };
    } finally {
      ipcRenderer.removeListener(IpcMessages.CLOUD_CHUNK, listener);
    }
  },
  cloudAbort: (requestUUID: string) =>
    ipcRenderer.invoke(IpcMessages.CLOUD_ABORT, requestUUID),
  setCloudApiKey: (provider: ChatProvider, apiKey: string) =>
    ipcRenderer.invoke(IpcMessages.CLOUD_SET_API_KEY, provider, apiKey),
  listCloudModels: (provider: ChatProvider) =>
    ipcRenderer.invoke(IpcMessages.CLOUD_LIST_MODELS, provider),
  clearCloudApiKey: (provider: ChatProvider) =>
    ipcRenderer.invoke(IpcMessages.CLOUD_CLEAR_API_KEY, provider),
};

contextBridge.exposeInMainWorld("clippy", clippyApi);
