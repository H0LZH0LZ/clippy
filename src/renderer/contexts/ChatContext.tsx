import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
  useCallback,
} from "react";
import { Message } from "../components/Message";
import { clippyApi } from "../clippyApi";
import { SharedStateContext } from "./SharedStateContext";
import { ChatRecord, MessageRecord } from "../../types/interfaces";
import { ANSWER_KEYS_BRACKETS, animator } from "../clippy-animation-helpers";
import {
  ChatProvider,
  getActiveProvider,
  getActiveSystemPrompt,
} from "../../sharedState";

type ClippyNamedStatus =
  | "welcome"
  | "idle"
  | "responding"
  | "thinking"
  | "goodbye";

export type ChatContextType = {
  messages: Message[];
  addMessage: (message: Message) => Promise<void>;
  setMessages: (messages: Message[]) => void;
  status: ClippyNamedStatus;
  setStatus: (status: ClippyNamedStatus) => void;
  // True once an API key is saved and a provider can answer
  isModelLoaded: boolean;
  activeProvider: ChatProvider | undefined;
  getSystemPrompt: () => string;
  isChatWindowOpen: boolean;
  setIsChatWindowOpen: (isChatWindowOpen: boolean) => void;
  chatRecords: Record<string, ChatRecord>;
  currentChatRecord: ChatRecord;
  selectChat: (chatId: string) => void;
  startNewChat: () => Promise<void>;
  renameChat: (chatId: string, name: string) => Promise<void>;
  deleteChat: (chatId: string) => Promise<void>;
  deleteAllChats: () => Promise<void>;
};

export const ChatContext = createContext<ChatContextType | undefined>(
  undefined,
);

export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentChatRecord, setCurrentChatRecord] = useState<ChatRecord>({
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    preview: "",
  });
  const [chatRecords, setChatRecords] = useState<Record<string, ChatRecord>>(
    {},
  );
  const [status, setStatus] = useState<ClippyNamedStatus>("welcome");
  const { settings } = useContext(SharedStateContext);
  const activeProvider = getActiveProvider(settings);
  const isModelLoaded = !!activeProvider;
  const [isChatWindowOpen, setIsChatWindowOpen] = useState(false);

  const getSystemPrompt = useCallback(() => {
    return getActiveSystemPrompt(settings).replace(
      "[LIST OF ANIMATIONS]",
      ANSWER_KEYS_BRACKETS.join(", "),
    );
  }, [settings.systemPrompt, settings.language]);

  const addMessage = useCallback(
    async (message: Message) => {
      setMessages((prevMessages) => [...prevMessages, message]);
    },
    [currentChatRecord, messages],
  );

  const selectChat = useCallback(
    async (chatId: string) => {
      try {
        const chatWithMessages = await clippyApi.getChatWithMessages(chatId);

        if (chatWithMessages) {
          setMessages(chatWithMessages.messages);
          setCurrentChatRecord(chatWithMessages.chat);
          animator.react("restoreChat");
        }
      } catch (error) {
        console.error(error);
      }
    },
    [currentChatRecord, messages],
  );

  const startNewChat = useCallback(async () => {
    // No need if there are no messages, we'll just keep the current chat
    // and update the timestamps
    if (messages.length === 0) {
      setCurrentChatRecord({
        ...currentChatRecord,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });

      return;
    }

    const newChatRecord = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      preview: "",
    };

    // It gets into the history with its first message
    setCurrentChatRecord(newChatRecord);
    setMessages([]);
  }, [currentChatRecord, messages]);

  const renameChat = useCallback(
    async (chatId: string, name: string) => {
      const chatWithMessages = await clippyApi.getChatWithMessages(chatId);

      if (!chatWithMessages) {
        return;
      }

      // The name replaces the beginning of the first message
      const rename = (record: ChatRecord) => ({ ...record, preview: name });

      await clippyApi.writeChatWithMessages({
        ...chatWithMessages,
        chat: rename(chatRecords[chatId] || chatWithMessages.chat),
      });
      setChatRecords((records) =>
        records[chatId]
          ? { ...records, [chatId]: rename(records[chatId]) }
          : records,
      );
      setCurrentChatRecord((record) =>
        record.id === chatId ? rename(record) : record,
      );
      animator.react("saved");
    },
    [chatRecords],
  );

  const deleteChat = useCallback(
    async (chatId: string) => {
      await clippyApi.deleteChat(chatId);
      animator.react("deleteChat");

      setChatRecords((prevChatRecords) => {
        const newChatRecords = { ...prevChatRecords };
        delete newChatRecords[chatId];
        return newChatRecords;
      });

      if (currentChatRecord.id === chatId) {
        await startNewChat();
      }
    },
    [currentChatRecord.id, startNewChat],
  );

  const deleteAllChats = useCallback(async () => {
    await clippyApi.deleteAllChats();
    animator.react("deleteChat");

    setChatRecords({});
    setMessages([]);
    startNewChat();
  }, [startNewChat]);

  // Update the chat record in the database whenever messages change
  useEffect(() => {
    const updatedChatRecord = {
      ...currentChatRecord,
      updatedAt: Date.now(),
      preview: currentChatRecord.preview || getPreviewFromMessages(messages),
    };

    const chatWithMessages = {
      chat: updatedChatRecord,
      messages: messages.map(messageRecordFromMessage),
    };

    setCurrentChatRecord(updatedChatRecord);

    // Show the chat in the history right away, not only after a restart
    if (messages.length > 0) {
      setChatRecords((prevChatRecords) => ({
        ...prevChatRecords,
        [updatedChatRecord.id]: updatedChatRecord,
      }));
    }

    clippyApi.writeChatWithMessages(chatWithMessages).catch((error) => {
      console.error(error);
    });
  }, [messages]);

  // At app startup, initially load the chat records from the main process
  useEffect(() => {
    clippyApi.getChatRecords().then((chatRecords) => {
      setChatRecords(chatRecords);
    });
  }, []);

  // Subscribe to the main process's newChat event
  useEffect(() => {
    clippyApi.offNewChat();
    clippyApi.onNewChat(async () => {
      animator.react("newChat");
      await startNewChat();
    });

    return () => {
      clippyApi.offNewChat();
    };
  }, [startNewChat]);

  const value = {
    chatRecords,
    currentChatRecord,
    selectChat,
    renameChat,
    deleteChat,
    deleteAllChats,
    startNewChat,
    messages,
    addMessage,
    setMessages,
    status,
    setStatus,
    isModelLoaded,
    activeProvider,
    getSystemPrompt,
    isChatWindowOpen,
    setIsChatWindowOpen,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);

  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }

  return context;
}

function messageRecordFromMessage(message: Message): MessageRecord {
  return {
    id: message.id,
    content: message.content,
    sender: message.sender,
    createdAt: message.createdAt,
    provider: message.provider,
    model: message.model,
  };
}

function getPreviewFromMessages(messages: Message[]): string {
  if (messages.length === 0) {
    return "";
  }

  if (messages[0].sender === "clippy") {
    return "Welcome to Clippy!";
  }

  // Remove newlines and limit to 100 characters
  return messages[0].content.replace(/\n/g, " ").substring(0, 100);
}
