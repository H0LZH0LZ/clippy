import {
  getAnsweringProvider,
  getNamePrompt,
  needsModelName,
  parseModelName,
} from "../chat-name";
import { IpcMessages } from "../ipc-messages";
import type { ChatProvider } from "../sharedState";
import type { ChatRecord } from "../types/interfaces";
import { getChatManager } from "./chats";
import { getCloudManager } from "./cloud";
import { getLogger } from "./logger";
import { getStateManager } from "./state";
import { getMainWindow } from "./windows";

// Older chats get their names a few at a time, when the history is opened
const MAX_CHATS_AT_ONCE = 20;
// Offline or without credit: do not ask again and again
const MAX_FAILURES = 3;

let failures = 0;
let queue: Promise<void> = Promise.resolve();
const waiting = new Set<string>();

/**
 * Let a model name a chat or check whether its name still fits. One after the
 * other, in the background.
 */
export function updateChatName(chatId: string): Promise<void> {
  if (!waiting.has(chatId)) {
    waiting.add(chatId);
    queue = queue
      .then(() => nameChat(chatId))
      .catch((error) => {
        failures++;
        getLogger().warn("Chats: could not name a chat", String(error));
      })
      .finally(() => waiting.delete(chatId));
  }

  return queue;
}

/**
 * Do the same for the latest chats that still need it
 */
export async function updateChatNames() {
  const chats = Object.values(await getChatManager().getChats())
    .filter(({ nameSource }) => nameSource !== "user")
    .sort((a, b) => b.updatedAt - a.updatedAt);
  let count = 0;

  // It may work again by now
  failures = 0;

  for (const { id } of chats) {
    const chat = await getChatManager().getChatWithMessages(id);

    if (chat && needsModelName(chat.chat, chat.messages)) {
      updateChatName(id);

      if (++count >= MAX_CHATS_AT_ONCE) {
        return;
      }
    }
  }
}

export async function renameChat(chatId: string, name: string) {
  tellRenderer(
    await getChatManager().setName(chatId, { name, nameSource: "user" }),
  );
}

async function nameChat(chatId: string) {
  const manager = getChatManager();
  const found = await manager.getChatWithMessages(chatId);

  if (
    !found ||
    failures >= MAX_FAILURES ||
    !needsModelName(found.chat, found.messages)
  ) {
    return;
  }

  const provider = getAnsweringProvider(found.messages) as ChatProvider;

  if (!getCloudManager().hasApiKey(provider)) {
    return;
  }

  const { language } = getStateManager().store.get("settings");
  const { systemPrompt, content } = getNamePrompt(
    found.chat,
    found.messages,
    language || "en",
  );
  const name = parseModelName(
    await getCloudManager().complete(provider, systemPrompt, content),
  );
  const current = (await manager.getChatWithMessages(chatId))?.chat;

  // The user was faster
  if (!current || current.nameSource === "user") {
    return;
  }

  failures = 0;
  tellRenderer(
    await manager.setName(chatId, {
      // An unusable answer counts as a check, or it would be asked every time
      name: name || current.name,
      nameSource: "model",
      nameCheckedAt: found.messages.length,
    }),
  );
}

function tellRenderer(chat: ChatRecord | undefined) {
  const window = getMainWindow();

  if (chat && window && !window.isDestroyed()) {
    window.webContents.send(IpcMessages.CHAT_RECORD_CHANGED, chat);
  }
}
