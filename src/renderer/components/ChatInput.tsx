import { useState, useEffect, useRef, useCallback } from "react";
import { useChat } from "../contexts/ChatContext";
import { useTranslation } from "../contexts/useTranslation";
import { animator } from "../clippy-animation-helpers";
import { VoiceButton } from "./VoiceButton";

export type ChatInputProps = {
  onSend: (message: string) => void;
  onAbort: () => void;
};

export function ChatInput({ onSend, onAbort }: ChatInputProps) {
  const { status } = useChat();
  const [message, setMessage] = useState("");
  const { isModelLoaded } = useChat();
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = useCallback(() => {
    const trimmedMessage = message.trim();

    if (trimmedMessage) {
      onSend(trimmedMessage);
      setMessage("");
    }
  }, [message, onSend]);

  const handleAbort = useCallback(() => {
    setMessage("");
    onAbort();
  }, [onAbort]);

  const handleSendOrAbort = useCallback(() => {
    if (status === "responding") {
      handleAbort();
    } else {
      handleSend();
    }
  }, [status, handleSend, handleAbort]);

  const buttonStyle: React.CSSProperties = {
    alignSelf: "flex-end",
    height: "23px",
  };

  useEffect(() => {
    if (isModelLoaded && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isModelLoaded]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      const trimmedMessage = message.trim();

      if (trimmedMessage) {
        onSend(trimmedMessage);
        setMessage("");
      }

      e.preventDefault();
      e.stopPropagation();
    }
  };

  const placeholder = isModelLoaded
    ? t("chat.placeholder")
    : t("chat.placeholderNoKey");

  return (
    <div style={{ display: "flex", alignItems: "flex-end" }}>
      <textarea
        className="chat-input"
        rows={1}
        ref={textareaRef}
        value={message}
        onChange={(e) => {
          if (!message && e.target.value) {
            animator.react("typing");
          }

          setMessage(e.target.value);
        }}
        disabled={!isModelLoaded}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        style={{
          flex: 1,
          marginRight: "8px",
          resize: "vertical",
          minHeight: "23px",
          width: 80,
        }}
      />
      <VoiceButton />
      <button
        className="primary"
        disabled={!isModelLoaded}
        style={buttonStyle}
        onClick={handleSendOrAbort}
      >
        {status === "responding" ? t("chat.abort") : t("chat.send")}
      </button>
    </div>
  );
}
