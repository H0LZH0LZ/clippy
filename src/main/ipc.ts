import { ipcMain } from "electron";
import {
  toggleChatWindow,
  maximizeChatWindow,
  resizeChatWindow,
  minimizeChatWindow,
  getBubbleTail,
  getCursorOffset,
} from "./windows";
import { IpcMessages } from "../ipc-messages";
import { getStateManager } from "./state";
import { getChatManager } from "./chats";
import { exportChat } from "./chat-export";
import { renameChat, updateChatName, updateChatNames } from "./chat-naming";
import { ChatWithMessages, CloudPromptRequest } from "../types/interfaces";
import { getMainAppMenu } from "./menu";
import {
  applyUpdate,
  checkForUpdates,
  getUpdateNotice,
  getUpdateStatus,
} from "./update";
import { getVersions } from "./helpers/getVersions";
import { getClippyDebugInfo } from "./debug-clippy";
import { getDebugManager } from "./debug";
import { getCloudManager } from "./cloud";
import { ChatProvider } from "../sharedState";
import { startVoiceInput, stopVoiceInput } from "./voice";
import { isAutostart } from "./autostart";
import { isGpuDisabled, restartApp } from "./gpu";

export function setupIpcListeners() {
  // Window
  ipcMain.handle(IpcMessages.TOGGLE_CHAT_WINDOW, () => toggleChatWindow());
  ipcMain.handle(IpcMessages.MINIMIZE_CHAT_WINDOW, () => minimizeChatWindow());
  ipcMain.handle(IpcMessages.MAXIMIZE_CHAT_WINDOW, () => maximizeChatWindow());
  ipcMain.handle(IpcMessages.RESIZE_CHAT_WINDOW, (_, height: number) =>
    resizeChatWindow(height),
  );
  ipcMain.handle(IpcMessages.POPUP_APP_MENU, () => getMainAppMenu().popup());
  ipcMain.handle(IpcMessages.START_VOICE_INPUT, () => startVoiceInput());
  ipcMain.handle(IpcMessages.STOP_VOICE_INPUT, () => stopVoiceInput());
  ipcMain.handle(
    IpcMessages.IS_STARTED_BY_USER,
    () => !isAutostart(process.argv),
  );
  ipcMain.handle(IpcMessages.GET_BUBBLE_TAIL, () => getBubbleTail());
  ipcMain.handle(IpcMessages.GET_CURSOR_OFFSET, () => getCursorOffset());

  // App
  ipcMain.handle(IpcMessages.IS_GPU_DISABLED, () => isGpuDisabled());
  ipcMain.handle(IpcMessages.RESTART_APP, () => restartApp());
  ipcMain.handle(IpcMessages.APP_CHECK_FOR_UPDATES, () => checkForUpdates());
  ipcMain.handle(IpcMessages.GET_UPDATE_STATUS, () => getUpdateStatus());
  ipcMain.handle(IpcMessages.GET_UPDATE_NOTICE, () => getUpdateNotice());
  ipcMain.handle(IpcMessages.APPLY_UPDATE, () => applyUpdate());
  ipcMain.handle(IpcMessages.APP_GET_VERSIONS, () => getVersions());

  // State
  ipcMain.handle(
    IpcMessages.STATE_GET_FULL,
    () => getStateManager().store.store,
  );
  ipcMain.handle(IpcMessages.STATE_SET, (_, key: string, value: any) =>
    getStateManager().store.set(key, value),
  );
  ipcMain.handle(IpcMessages.STATE_GET, (_, key: string) =>
    getStateManager().store.get(key),
  );
  ipcMain.handle(IpcMessages.STATE_OPEN_IN_EDITOR, () =>
    getStateManager().store.openInEditor(),
  );

  // Debug
  ipcMain.handle(
    IpcMessages.DEBUG_STATE_GET_FULL,
    () => getDebugManager().store.store,
  );
  ipcMain.handle(IpcMessages.DEBUG_STATE_SET, (_, key: string, value: any) =>
    getDebugManager().store.set(key, value),
  );
  ipcMain.handle(IpcMessages.DEBUG_STATE_GET, (_, key: string) =>
    getDebugManager().store.get(key),
  );
  ipcMain.handle(IpcMessages.DEBUG_STATE_OPEN_IN_EDITOR, () =>
    getDebugManager().store.openInEditor(),
  );
  ipcMain.handle(IpcMessages.DEBUG_GET_DEBUG_INFO, () => getClippyDebugInfo());

  // Chat
  ipcMain.handle(IpcMessages.CHAT_GET_CHAT_RECORDS, () =>
    getChatManager().getChats(),
  );
  ipcMain.handle(IpcMessages.CHAT_GET_CHAT_WITH_MESSAGES, (_, chatId: string) =>
    getChatManager().getChatWithMessages(chatId),
  );
  ipcMain.handle(
    IpcMessages.CHAT_WRITE_CHAT_WITH_MESSAGES,
    async (_, chatWithMessages: ChatWithMessages) => {
      const chat =
        await getChatManager().writeChatWithMessages(chatWithMessages);

      if (chat) {
        updateChatName(chat.id);
      }

      return chat;
    },
  );
  ipcMain.handle(
    IpcMessages.CHAT_RENAME_CHAT,
    (_, chatId: string, name: string) => renameChat(chatId, name),
  );
  ipcMain.handle(IpcMessages.CHAT_UPDATE_NAMES, () => updateChatNames());
  ipcMain.handle(IpcMessages.CHAT_EXPORT_CHAT, (_, chatId: string) =>
    exportChat(chatId),
  );
  ipcMain.handle(IpcMessages.CHAT_DELETE_CHAT, (_, chatId: string) =>
    getChatManager().deleteChat(chatId),
  );
  ipcMain.handle(IpcMessages.CHAT_DELETE_ALL_CHATS, () =>
    getChatManager().deleteAllChats(),
  );

  // Cloud providers
  ipcMain.handle(
    IpcMessages.CLOUD_PROMPT,
    (event, request: CloudPromptRequest) =>
      getCloudManager().prompt(event.sender, request),
  );
  ipcMain.handle(IpcMessages.CLOUD_ABORT, (_, requestUUID: string) =>
    getCloudManager().abort(requestUUID),
  );
  ipcMain.handle(
    IpcMessages.CLOUD_SET_API_KEY,
    (_, provider: ChatProvider, apiKey: string) =>
      getCloudManager().setApiKey(provider, apiKey),
  );
  ipcMain.handle(IpcMessages.CLOUD_LIST_MODELS, (_, provider: ChatProvider) =>
    getCloudManager().listModels(provider),
  );
  ipcMain.handle(IpcMessages.CLOUD_CLEAR_API_KEY, (_, provider: ChatProvider) =>
    getCloudManager().clearApiKey(provider),
  );
}
