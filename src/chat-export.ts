import { Language, translate } from "./i18n";
import { ChatProvider, PROVIDER_LABELS } from "./sharedState";
import type { ChatWithMessages, MessageRecord } from "./types/interfaces";

const MAX_FILE_NAME_LENGTH = 60;

/**
 * A chat as Markdown, to keep it or to hand it to another program
 */
export function formatChat(
  { chat, messages }: ChatWithMessages,
  language: Language,
): string {
  const date = new Date(chat.updatedAt).toLocaleString(language, {
    dateStyle: "long",
    timeStyle: "short",
  });
  const parts = messages
    .filter(({ content }) => content)
    .map((message) => `## ${getAuthor(message, language)}\n\n${message.content}`);

  return [`# ${getName(chat.preview)}`, `Clippy, ${date}`, ...parts, ""]
    .join("\n\n")
    .replace(/\n+$/, "\n");
}

/**
 * The name of the chat without characters that Windows forbids in file names
 */
export function getExportFileName(preview: string): string {
  const name = getName(preview)
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, MAX_FILE_NAME_LENGTH)
    .replace(/^[\s.]+|[\s.]+$/g, "");

  return `${name || "Clippy"}.md`;
}

function getName(preview: string): string {
  return preview.replace(/\s+/g, " ").trim() || "Clippy";
}

function getAuthor(message: MessageRecord, language: Language): string {
  if (message.sender === "user") {
    return translate(language, "chats.exportUser");
  }

  const provider = PROVIDER_LABELS[message.provider as ChatProvider];
  const details = [provider, message.model].filter(Boolean).join(", ");

  return details ? `Clippy (${details})` : "Clippy";
}
