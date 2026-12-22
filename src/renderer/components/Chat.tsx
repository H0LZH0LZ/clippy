import { useState } from "react";

import { Message } from "./Message";
import { ChatInput } from "./ChatInput";
import { ANIMATION_KEYS, animator } from "../clippy-animation-helpers";
import { splitAnimationKey } from "../answer-animation";
import { useChat } from "../contexts/ChatContext";
import { clippyApi } from "../clippyApi";
import { SetupGuide } from "./SetupGuide";
import { useTranslation } from "../contexts/useTranslation";
import { CloudChatMessage } from "../../types/interfaces";

export type ChatProps = {
  style?: React.CSSProperties;
};

export function Chat({ style }: ChatProps) {
  const {
    setStatus,
    status,
    messages,
    addMessage,
    activeProvider,
    getSystemPrompt,
  } = useChat();
  const { t } = useTranslation();
  const [streamingMessageContent, setStreamingMessageContent] =
    useState<string>("");
  const [lastRequestUUID, setLastRequestUUID] = useState<string>(
    crypto.randomUUID(),
  );

  const handleAbortMessage = () => {
    clippyApi.cloudAbort(lastRequestUUID);
    animator.react("aborted");
  };

  const handleSendMessage = async (message: string) => {
    if (status !== "idle") {
      return;
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      content: message,
      sender: "user",
      createdAt: Date.now(),
    };

    await addMessage(userMessage);
    setStreamingMessageContent("");
    setStatus("thinking");

    try {
      const requestUUID = crypto.randomUUID();
      setLastRequestUUID(requestUUID);

      let fullContent = "";
      let filteredContent = "";
      let hasPlayedAnimation = false;

      const handleChunk = (chunk: string | null) => {
        if (chunk === null) {
          fullContent = "";
          filteredContent = "";
          hasPlayedAnimation = false;
          setStreamingMessageContent("");
          setStatus("thinking");
          animator.react("searching");
          return;
        }

        if (fullContent === "") {
          setStatus("responding");
        }

        fullContent += chunk;

        const { text, animationKey } = splitAnimationKey(
          fullContent,
          ANIMATION_KEYS,
        );

        filteredContent = text;

        // An answer without a keyword gets a matching animation as well
        if (!hasPlayedAnimation && (animationKey || text)) {
          hasPlayedAnimation = true;

          if (animationKey) {
            animator.playKey(animationKey);
          } else {
            animator.react("answer");
          }
        }

        setStreamingMessageContent(filteredContent);
      };

      // Hosted models keep no session, so the whole conversation is sent
      const history: CloudChatMessage[] = [...messages, userMessage]
        .filter((m) => !!m.content && !m.children)
        .map((m) => ({
          role: m.sender === "clippy" ? "assistant" : "user",
          content: m.content,
        }));

      const answeredBy = await clippyApi.cloudPrompt(
        { requestUUID, messages: history, systemPrompt: getSystemPrompt() },
        handleChunk,
      );

      // An aborted request may end before any text arrived
      if (!filteredContent) {
        return;
      }

      // Once streaming is complete, add the full message to the messages array
      // and clear the streaming message
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        content: filteredContent,
        sender: "clippy",
        createdAt: Date.now(),
        provider: answeredBy.provider,
        model: answeredBy.model,
        searchSuggestions: answeredBy.searchSuggestions,
      };

      addMessage(assistantMessage);
    } catch (error) {
      console.error(error);
      animator.react("error");

      addMessage({
        id: crypto.randomUUID(),
        children: (
          <p>
            {t("chat.error")}{" "}
            {error instanceof Error ? error.message : String(error)}
          </p>
        ),
        sender: "clippy",
        createdAt: Date.now(),
      });
    } finally {
      setStreamingMessageContent("");
      setStatus("idle");
    }
  };

  // Nobody can answer yet: walk the user through getting an API key
  if (!activeProvider) {
    return (
      <div style={style} className="chat-container">
        <SetupGuide />
      </div>
    );
  }

  return (
    <div style={style} className="chat-container">
      {messages.map((message) => (
        <Message key={message.id} message={message} />
      ))}
      {status === "responding" && (
        <Message
          message={{
            id: "streaming",
            content: streamingMessageContent,
            sender: "clippy",
            createdAt: Date.now(),
          }}
        />
      )}
      <ChatInput onSend={handleSendMessage} onAbort={handleAbortMessage} />
    </div>
  );
}
