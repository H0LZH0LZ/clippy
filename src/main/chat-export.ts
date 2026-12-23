import { app, dialog } from "electron";
import fs from "fs";
import path from "path";

import { formatChat, getExportFileName } from "../chat-export";
import { translate } from "../i18n";
import { getChatManager } from "./chats";
import { getLogger } from "./logger";
import { getStateManager } from "./state";
import { getMainWindow } from "./windows";

/**
 * Ask where to save a chat and write it as a Markdown file
 *
 * @returns True if it has been saved
 */
export async function exportChat(chatId: string): Promise<boolean> {
  const chat = await getChatManager().getChatWithMessages(chatId);
  const window = getMainWindow();

  if (!chat || !window) {
    return false;
  }

  // The character is always on top, so the dialog has to belong to it
  const { canceled, filePath } = await dialog.showSaveDialog(window, {
    defaultPath: path.join(
      app.getPath("documents"),
      getExportFileName(chat.chat.preview),
    ),
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });

  if (canceled || !filePath) {
    return false;
  }

  const language = getStateManager().store.get("settings").language || "en";

  try {
    await fs.promises.writeFile(filePath, formatChat(chat, language), "utf8");

    return true;
  } catch (error) {
    getLogger().warn("Chats: could not export a chat", error);
    await dialog.showMessageBox(window, {
      type: "warning",
      message: translate(language, "chats.exportFailed"),
      detail: error instanceof Error ? error.message : undefined,
    });

    return false;
  }
}
