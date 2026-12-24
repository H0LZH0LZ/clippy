import { useState, useEffect, useRef, useCallback } from "react";
import { useChat } from "../contexts/ChatContext";
import { useTranslation } from "../contexts/useTranslation";
import { animator } from "../clippy-animation-helpers";
import { VoiceButton } from "./VoiceButton";
import { extendVoiceTimeout } from "../voice-timeout";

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
    <div className="chat-input-row">
      <div className="chat-field">
        <textarea
          className="chat-input"
          rows={1}
          ref={textareaRef}
          value={message}
          onChange={(e) => {
            if (!message && e.target.value) {
              animator.react("typing");
            }

            extendVoiceTimeout();
            setMessage(e.target.value);
          }}
          disabled={!isModelLoaded}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
        />
        <VoiceButton />
      </div>
      <button
        className="primary"
        disabled={!isModelLoaded}
        onClick={handleSendOrAbort}
      >
        {status === "responding" ? t("chat.abort") : t("chat.send")}
      </button>
    </div>
  );
}
