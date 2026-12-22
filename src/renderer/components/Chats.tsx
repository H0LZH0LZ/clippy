import { useChat } from "../contexts/ChatContext";
import { TableView } from "./TableView";
import { formatDistance } from "date-fns";
import { clippyApi } from "../clippyApi";
import { useState } from "react";
import { de as deLocale } from "date-fns/locale";
import { useTranslation } from "../contexts/useTranslation";

export type SettingsTab = "general" | "model" | "advanced" | "about";

export type SettingsProps = {
  onClose: () => void;
};

export const Chats: React.FC<SettingsProps> = ({ onClose }) => {
  const {
    chatRecords,
    currentChatRecord,
    selectChat,
    deleteChat,
    deleteAllChats,
  } = useChat();
  const { t, language } = useTranslation();
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedChatIndex, setSelectedChatIndex] = useState<number | null>(
    null,
  );

  const chatsWithPreview = Object.values(chatRecords).map((chat) => ({
    id: chat.id,
    lastUpdated: formatDistance(chat.updatedAt, new Date(), {
      addSuffix: true,
      locale: language === "de" ? deLocale : undefined,
    }),
    preview: chat.preview,
  }));

  const handleSelectChat = async (index: number) => {
    setSelectedChatIndex(index);
  };

  const handleRestoreChat = async () => {
    if (
      selectedChatIndex === null ||
      selectedChatIndex >= chatsWithPreview.length
    ) {
      return;
    }

    selectChat(chatsWithPreview[selectedChatIndex].id);
    onClose();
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

  const columns = [
    { key: "preview", header: t("chats.preview") },
    { key: "lastUpdated", header: t("chats.lastUpdated") },
  ];

  return (
    <div className="chats-container">
      <div className="button-row is-even">
        <button
          onClick={handleRestoreChat}
          disabled={selectedChatIndex === null}
        >
          {t("chats.restore")}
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
        initialSelectedIndex={Object.values(chatRecords).findIndex(
          (chat) => chat.id === currentChatRecord.id,
        )}
      />
    </div>
  );
};
