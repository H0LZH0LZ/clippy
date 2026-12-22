import { useCallback } from "react";

import { clippyApi } from "../clippyApi";
import { useBubbleView } from "../contexts/BubbleViewContext";
import { useChat } from "../contexts/ChatContext";
import { useTranslation } from "../contexts/useTranslation";

// Voice typing is a Windows feature
const IS_WINDOWS = navigator.userAgent.includes("Windows");
// Time for the speech bubble to open or to switch to the chat
const CHAT_READY_DELAY = 500;

/**
 * Microphone next to the character: opens the chat and starts Windows voice
 * typing in the message field.
 */
export function VoiceButton() {
  const { isChatWindowOpen, setIsChatWindowOpen, activeProvider } = useChat();
  const { currentView, setCurrentView } = useBubbleView();
  const { t } = useTranslation();

  const handleClick = useCallback(async () => {
    if (!isChatWindowOpen || currentView !== "chat") {
      setIsChatWindowOpen(true);
      setCurrentView("chat");
      await new Promise((resolve) => setTimeout(resolve, CHAT_READY_DELAY));
    }

    await clippyApi.startVoiceInput();
  }, [isChatWindowOpen, setIsChatWindowOpen, currentView, setCurrentView]);

  // Without an API key there is no message field to talk into
  if (!IS_WINDOWS || !activeProvider) {
    return null;
  }

  return (
    <button
      className="voice-button app-no-drag"
      aria-label={t("chat.voice")}
      title={t("chat.voice")}
      onClick={handleClick}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        <rect x="5.5" y="1" width="5" height="8.5" rx="2.5" fill="currentColor" />
        <path
          d="M3 7.5a5 5 0 0 0 10 0M8 12.5V15M5.5 15h5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
