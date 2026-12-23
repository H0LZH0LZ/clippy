import { app } from "electron";
import fs from "fs";
import path from "path";

import { isNameOutdated, withName } from "../chat-name";
import {
  ChatRecord,
  ChatWithMessages,
  MessageRecord,
} from "../types/interfaces";

export class ChatManager {
  private chatsIndexPath = path.join(
    app.getPath("userData"),
    "chats",
    "chats.json",
  );
  private chatRecords: Record<string, ChatRecord> = this.getChatsFromDisk();
  private messageRecords: Record<string, MessageRecord[]> = {};
  private namesAdded: Promise<void> | undefined;

  public async getChatWithMessages(
    chatId: string,
  ): Promise<ChatWithMessages | null> {
    if (this.messageRecords[chatId] && this.chatRecords[chatId]) {
      return {
        chat: this.chatRecords[chatId],
        messages: this.messageRecords[chatId],
      };
    } else {
      return this.getChatWithMessagesFromDisk(chatId);
    }
  }

  public async writeChatWithMessages(
    chatWithMessages: ChatWithMessages,
  ): Promise<ChatRecord | undefined> {
    if (!chatWithMessages?.chat?.id) {
      console.error(
        "writeChatWithMessages: malformed request",
        chatWithMessages,
      );
      return;
    }

    if (chatWithMessages.messages.length === 0) {
      return;
    }

    const { messages } = chatWithMessages;
    const { id } = chatWithMessages.chat;
    const stored = this.chatRecords[id];
    const { name, nameSource, nameCheckedAt }: Partial<ChatRecord> =
      (!isNameOutdated(stored, chatWithMessages.chat) && stored) || {};
    // The name is only changed by setName(). What the renderer sends can be
    // older than that.
    const chat = withName(
      nameSource
        ? { ...chatWithMessages.chat, name, nameSource, nameCheckedAt }
        : {
            ...chatWithMessages.chat,
            name: undefined,
            nameSource: undefined,
            nameCheckedAt: undefined,
          },
      messages,
    );

    await this.store({ chat, messages });

    return chat;
  }

  /**
   * Change the name of a chat
   */
  public async setName(
    chatId: string,
    name: Pick<ChatRecord, "name" | "nameSource" | "nameCheckedAt">,
  ): Promise<ChatRecord | undefined> {
    const chatWithMessages = await this.getChatWithMessages(chatId);

    // It may have been deleted in the meantime
    if (!chatWithMessages || !this.chatRecords[chatId]) {
      return undefined;
    }

    const chat = { ...this.chatRecords[chatId], ...name };

    await this.store({ chat, messages: chatWithMessages.messages });

    return chat;
  }

  private async store(chatWithMessages: ChatWithMessages): Promise<void> {
    const { chat, messages } = chatWithMessages;

    this.chatRecords[chat.id] = chat;
    this.messageRecords[chat.id] = messages;

    await this.writeChatToDisk(chatWithMessages);
    await this.writeChatsIndexToDisk();
  }

  /**
   * Chats of earlier versions have no name yet
   */
  private async addMissingNames(): Promise<void> {
    let isChanged = false;

    for (const chat of Object.values(this.chatRecords)) {
      if (chat.nameSource) {
        continue;
      }

      const messages = (await this.getChatWithMessages(chat.id))?.messages;

      if (messages?.length && this.chatRecords[chat.id] === chat) {
        this.chatRecords[chat.id] = withName(chat, messages);
        isChanged = true;
      }
    }

    if (isChanged) {
      await this.writeChatsIndexToDisk();
    }
  }

  public async getChats(): Promise<Record<string, ChatRecord>> {
    this.namesAdded = this.namesAdded || this.addMissingNames();
    await this.namesAdded;

    return this.chatRecords;
  }

  public async deleteChat(chatId: string): Promise<void> {
    delete this.chatRecords[chatId];
    delete this.messageRecords[chatId];
    await this.writeChatsIndexToDisk();
    await this.deleteChatFromDisk(chatId);
  }

  public async deleteAllChats(): Promise<void> {
    this.chatRecords = {};
    this.messageRecords = {};

    await this.deleteAllChatsFromDisk();
    await this.writeChatsIndexToDisk();
  }

  private async writeChatsIndexToDisk(): Promise<void> {
    try {
      await fs.promises.mkdir(this.getChatsPath(), { recursive: true });
      await fs.promises.writeFile(
        this.chatsIndexPath,
        JSON.stringify(this.chatRecords, null, 2),
      );
    } catch (error) {
      console.error("Error writing chats index file:", error);
    }
  }

  private async deleteAllChatsFromDisk(): Promise<void> {
    const chatsPath = this.getChatsPath();

    try {
      if (fs.existsSync(chatsPath)) {
        await fs.promises.rm(chatsPath, { recursive: true, force: true });
      }
    } catch (error) {
      console.error("Error deleting all chats from disk:", error);
    }
  }

  private async deleteChatFromDisk(chatId: string): Promise<void> {
    const chatPath = this.getChatPath(chatId);

    try {
      if (fs.existsSync(chatPath)) {
        await fs.promises.unlink(chatPath);
      }
    } catch (error) {
      console.error(`Error deleting chat file ${chatPath}:`, error);
    }
  }

  private async writeChatToDisk(
    chatWithMessages: ChatWithMessages,
  ): Promise<void> {
    const chatPath = this.getChatPath(chatWithMessages.chat.id);

    try {
      await fs.promises.mkdir(this.getChatsPath(), { recursive: true });
      await fs.promises.writeFile(
        chatPath,
        JSON.stringify(chatWithMessages, null, 2),
      );
    } catch (error) {
      console.error(`Error writing chat file ${chatPath}:`, error);
    }
  }

  private async getChatWithMessagesFromDisk(
    chatId: string,
  ): Promise<ChatWithMessages | null> {
    const chatPath = this.getChatPath(chatId);

    if (!fs.existsSync(chatPath)) {
      return null;
    }

    try {
      const content = await fs.promises.readFile(chatPath, "utf8");
      const chatWithMessages = JSON.parse(content);

      // Update in-memory records
      this.messageRecords[chatId] = chatWithMessages.messages;

      return {
        ...chatWithMessages,
        chat: this.chatRecords[chatId] || chatWithMessages.chat,
      };
    } catch (error) {
      console.error(`Error reading chat file ${chatPath}:`, error);
      return null;
    }
  }

  private getChatsFromDisk(): Record<string, ChatRecord> {
    let result: Record<string, ChatRecord> = {};

    if (!fs.existsSync(this.chatsIndexPath)) {
      return result;
    }

    try {
      result = JSON.parse(fs.readFileSync(this.chatsIndexPath, "utf8"));
    } catch (error) {
      console.error("Error reading chats index file:", error);
    }

    return result;
  }

  private getChatsPath() {
    return path.join(app.getPath("userData"), "chats");
  }

  private getChatPath(chatId: string) {
    return path.join(this.getChatsPath(), `${chatId}.json`);
  }
}

let _chatManager: ChatManager | null = null;

export function getChatManager() {
  if (!_chatManager) {
    _chatManager = new ChatManager();
  }

  return _chatManager;
}
