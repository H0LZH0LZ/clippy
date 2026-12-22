import { useState } from "react";

import { Message } from "./Message";
import { ChatInput } from "./ChatInput";
import { ANIMATION_KEYS_BRACKETS } from "../clippy-animation-helpers";
import { useChat } from "../contexts/ChatContext";
import { clippyApi, electronAi } from "../clippyApi";
import { CloudChatMessage } from "../../types/interfaces";

export type ChatProps = {
  style?: React.CSSProperties;
};

export function Chat({ style }: ChatProps) {
  const {
    setAnimationKey,
    setStatus,
    status,
    messages,
    addMessage,
    isCloudProvider,
    getCloudSystemPrompt,
  } = useChat();
  const [streamingMessageContent, setStreamingMessageContent] =
    useState<string>("");
  const [lastRequestUUID, setLastRequestUUID] = useState<string>(
    crypto.randomUUID(),
  );

  const handleAbortMessage = () => {
    if (isCloudProvider) {
      clippyApi.cloudAbort(lastRequestUUID);
    } else {
      electronAi.abortRequest(lastRequestUUID);
    }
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
      let hasSetAnimationKey = false;

      const handleChunk = (chunk: string) => {
        if (fullContent === "") {
          setStatus("responding");
        }

        if (!hasSetAnimationKey) {
          const { text, animationKey } = filterMessageContent(
            fullContent + chunk,
          );

          filteredContent = text;
          fullContent = fullContent + chunk;

          if (animationKey) {
            setAnimationKey(animationKey);
            hasSetAnimationKey = true;
          }
        } else {
          filteredContent += chunk;
        }

        setStreamingMessageContent(filteredContent);
      };

      if (isCloudProvider) {
        // Hosted models keep no session, so the whole conversation is sent
        const history: CloudChatMessage[] = [...messages, userMessage]
          .filter((m) => !!m.content && !m.children)
          .map((m) => ({
            role: m.sender === "clippy" ? "assistant" : "user",
            content: m.content,
          }));

        await clippyApi.cloudPrompt(
          {
            requestUUID,
            messages: history,
            systemPrompt: getCloudSystemPrompt(),
          },
          handleChunk,
        );
      } else {
        const response = await window.electronAi.promptStreaming(message, {
          requestUUID,
        });

        for await (const chunk of response) {
          handleChunk(chunk);
        }
      }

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
      };

      addMessage(assistantMessage);
    } catch (error) {
      console.error(error);

      if (isCloudProvider) {
        addMessage({
          id: crypto.randomUUID(),
          children: (
            <p>
              Sorry, that request did not go through:{" "}
              {error instanceof Error ? error.message : String(error)}
            </p>
          ),
          sender: "clippy",
          createdAt: Date.now(),
        });
      }
    } finally {
      setStreamingMessageContent("");
      setStatus("idle");
    }
  };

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

/**
 * Filter the message content to get the text and animation key
 *
 * @param content - The content of the message
 * @returns The text and animation key
 */
function filterMessageContent(content: string): {
  text: string;
  animationKey: string;
} {
  let text = content;
  let animationKey = "";

  if (content === "[") {
    text = "";
  } else if (/^\[[A-Za-z]*$/m.test(content)) {
    text = content.replace(/^\[[A-Za-z]*$/m, "").trim();
  } else {
    // Check for animation keys in brackets
    for (const key of ANIMATION_KEYS_BRACKETS) {
      if (content.startsWith(key)) {
        animationKey = key.slice(1, -1);
        text = content.slice(key.length).trim();
        break;
      }
    }
  }

  return { text, animationKey };
}
