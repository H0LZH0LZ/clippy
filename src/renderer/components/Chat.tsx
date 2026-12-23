import { useState } from "react";

import { Message } from "./Message";
import { ChatInput } from "./ChatInput";
import { ANIMATION_KEYS, animator } from "../clippy-animation-helpers";
import { splitAnimationKey } from "../answer-animation";
import { createSmoothText } from "../smooth-text";
import { useChat } from "../contexts/ChatContext";
import { clippyApi } from "../clippyApi";
import { SetupGuide } from "./SetupGuide";
import { useSharedState } from "../contexts/SharedStateContext";
import { useTranslation } from "../contexts/useTranslation";
import { speak, stopSpeaking } from "../speech";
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
    deleteMessage,
    activeProvider,
    getSystemPrompt,
  } = useChat();
  const { t, language } = useTranslation();
  const { settings } = useSharedState();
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

    stopSpeaking();

    const userMessage: Message = {
      id: crypto.randomUUID(),
      content: message,
      sender: "user",
      createdAt: Date.now(),
    };

    await addMessage(userMessage);
    setStreamingMessageContent("");
    setStatus("thinking");

    let stopSmoothText: (() => void) | undefined;

    try {
      const requestUUID = crypto.randomUUID();
      setLastRequestUUID(requestUUID);

      let fullContent = "";
      let filteredContent = "";
      let hasPlayedAnimation = false;
      // The text appears at an even pace, however unevenly it arrives
      const smoothText = createSmoothText(setStreamingMessageContent);
      stopSmoothText = smoothText.cancel;

      const handleChunk = (chunk: string) => {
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

        smoothText.set(filteredContent);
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

      // Add what has not arrived in chunks
      if (answeredBy.text && answeredBy.text !== fullContent) {
        fullContent = "";
        handleChunk(answeredBy.text);
      }

      // An aborted request may end before any text arrived
      if (!filteredContent) {
        return;
      }

      // Let the rest of the answer run out before it becomes a message.
      // A stopped answer ends right away.
      if (answeredBy.aborted) {
        smoothText.cancel();
      } else {
        await smoothText.finish();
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
      };

      addMessage(assistantMessage);

      if (settings.readAloud && !answeredBy.aborted) {
        speak(assistantMessage.id, filteredContent, language);
      }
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
      stopSmoothText?.();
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

  const isBusy = status === "thinking" || status === "responding";
  // The button is below the answer. A question without one has its own.
  const canDelete = (message: Message, index: number) =>
    message.sender === "clippy" ||
    (messages[index + 1]?.sender !== "clippy" &&
      !(isBusy && index === messages.length - 1));

  return (
    <div style={style} className="chat-container">
      {messages.map((message, index) => (
        <Message
          key={message.id}
          message={message}
          isBusy={isBusy}
          onDelete={
            canDelete(message, index)
              ? () => deleteMessage(message.id)
              : undefined
          }
        />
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
