import { useChat } from "../contexts/ChatContext";
import { Column, TableView } from "./TableView";
import { formatDistanceStrict } from "date-fns";
import { clippyApi } from "../clippyApi";
import { animator } from "../clippy-animation-helpers";
import { useEffect, useRef, useState } from "react";
import { getChatName } from "../../chat-name";
import { de as deLocale } from "date-fns/locale";
import { useTranslation } from "../contexts/useTranslation";

export type SettingsTab = "general" | "model" | "advanced" | "about";

export type SettingsProps = {
  onClose: () => void;
};

const MAX_NAME_LENGTH = 100;

/**
 * Takes the place of the name while it is being changed. Enter and leaving the
 * field save, Escape does not.
 */
const NameField: React.FC<{
  name: string;
  label: string;
  onDone: (name?: string) => void;
}> = ({ name, label, onDone }) => {
  const [value, setValue] = useState(name);
  // Removing the field makes it lose the focus as well
  const isDone = useRef(false);
  const finish = (newName?: string) => {
    if (!isDone.current) {
      isDone.current = true;
      onDone(newName);
    }
  };

  return (
    <input
      className="name-field"
      type="text"
      aria-label={label}
      autoFocus
      maxLength={MAX_NAME_LENGTH}
      value={value}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(value)}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        // The table uses the arrow keys to choose a row
        event.stopPropagation();

        if (event.key === "Enter") {
          finish(value);
        } else if (event.key === "Escape") {
          finish();
        }
      }}
    />
  );
};

export const Chats: React.FC<SettingsProps> = ({ onClose }) => {
  const {
    chatRecords,
    currentChatRecord,
    selectChat,
    renameChat,
    deleteChat,
    deleteAllChats,
  } = useChat();
  const { t, language } = useTranslation();
  const [isDeleting, setIsDeleting] = useState(false);
  const currentChatIndex = Object.keys(chatRecords).indexOf(
    currentChatRecord.id,
  );
  // The table starts with the current chat selected
  const [selectedChatIndex, setSelectedChatIndex] = useState<number | null>(
    currentChatIndex >= 0 ? currentChatIndex : null,
  );
  const [renamedChatId, setRenamedChatId] = useState<string | null>(null);
  const wasRenaming = useRef(false);

  useEffect(() => {
    clippyApi.updateChatNames();
  }, []);

  const chatsWithPreview = Object.values(chatRecords).map((chat) => ({
    id: chat.id,
    lastUpdated: formatDistanceStrict(chat.updatedAt, new Date(), {
      addSuffix: true,
      locale: language === "de" ? deLocale : undefined,
    }),
    lastUpdatedDate: new Date(chat.updatedAt).toLocaleString(language),
    name: getChatName(chat),
    preview: chat.preview,
  }));

  const handleSelectChat = async (index: number) => {
    setSelectedChatIndex(index);
  };

  const openChat = (index: number) => {
    const chat = chatsWithPreview[index];

    if (chat) {
      selectChat(chat.id);
      onClose();
    }
  };

  const handleExportChat = async () => {
    const chat =
      selectedChatIndex === null
        ? undefined
        : chatsWithPreview[selectedChatIndex];

    if (chat && (await clippyApi.exportChat(chat.id))) {
      animator.react("saved");
    }
  };

  const handleRename = async (chatId: string, name?: string) => {
    const newName = name?.trim();

    setRenamedChatId(null);

    if (newName && newName !== chatRecords[chatId]?.name) {
      await renameChat(chatId, newName);
    }
  };

  const handleDeleteChat = async (chatId: string) => {
    if (!confirm(t("chats.confirmDelete"))) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteChat(chatId);
      setSelectedChatIndex(null);
    } catch (error) {
      console.error("Failed to delete chat:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (
      selectedChatIndex === null ||
      selectedChatIndex >= chatsWithPreview.length
    ) {
      return;
    }

    const chatId = chatsWithPreview[selectedChatIndex].id;
    await handleDeleteChat(chatId);
  };

  const handleDeleteAllChats = async () => {
    if (!confirm(t("chats.confirmDeleteAll"))) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteAllChats();
      setSelectedChatIndex(null);
    } catch (error) {
      console.error("Failed to delete all chats:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column[] = [
    {
      key: "name",
      header: t("chats.name"),
      render: ({ id, name, preview }) =>
        id === renamedChatId ? (
          <NameField
            name={String(name)}
            label={t("chats.name")}
            onDone={(newName) => handleRename(String(id), newName)}
          />
        ) : (
          // The first question in full
          <span title={`${preview}\n\n${t("chats.openHint")}`}>{name}</span>
        ),
    },
    {
      key: "lastUpdated",
      header: t("chats.lastUpdated"),
      width: "8.5em",
      render: ({ lastUpdated, lastUpdatedDate }) => (
        <span title={String(lastUpdatedDate)}>{lastUpdated}</span>
      ),
    },
  ];

  return (
    <div className="chats-container">
      <div className="button-row is-even">
        <button
          // By the time of the click, the field has already saved and closed
          onMouseDown={() => (wasRenaming.current = renamedChatId !== null)}
          onClick={() => {
            if (!wasRenaming.current && selectedChatIndex !== null) {
              setRenamedChatId(chatsWithPreview[selectedChatIndex]?.id ?? null);
            }

            wasRenaming.current = false;
          }}
          disabled={selectedChatIndex === null}
        >
          {t("chats.rename")}
        </button>
        <button
          onClick={handleExportChat}
          disabled={selectedChatIndex === null}
        >
          {t("chats.export")}
        </button>
        <button
          onClick={handleDeleteSelected}
          disabled={isDeleting || selectedChatIndex === null}
        >
          {t("chats.deleteSelected")}
        </button>
        <button onClick={handleDeleteAllChats} disabled={isDeleting}>
          {t("chats.deleteAll")}
        </button>
      </div>

      <TableView
        columns={columns}
        data={chatsWithPreview}
        onRowSelect={handleSelectChat}
        onRowOpen={openChat}
        initialSelectedIndex={selectedChatIndex ?? undefined}
      />
    </div>
  );
};
