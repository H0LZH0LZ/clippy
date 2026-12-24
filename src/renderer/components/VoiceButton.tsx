import { useCallback } from "react";

import { animator } from "../clippy-animation-helpers";
import { IS_ANDROID_APP } from "../clippyApi";
import { stopSpeaking } from "../speech";
import { toggleVoiceInput } from "../voice-timeout";
import { useChat } from "../contexts/ChatContext";
import { useTranslation } from "../contexts/useTranslation";

// Voice typing is a Windows feature. The Android app asks the voice input
// of the phone instead.
const IS_WINDOWS = navigator.userAgent.includes("Windows");

/**
 * Microphone inside the message field: starts Windows voice typing there, another
 * click ends it.
 */
export function VoiceButton() {
  const { activeProvider } = useChat();
  const { t } = useTranslation();

  const handleClick = useCallback(async () => {
    // The microphone would hear it
    stopSpeaking();

    if (await toggleVoiceInput()) {
      animator.react("listening");
    }
  }, []);

  // Without an API key there is no message field to talk into
  if (!(IS_WINDOWS || IS_ANDROID_APP) || !activeProvider) {
    return null;
  }

  return (
    <button
      className="voice-button"
      aria-label={t("chat.voice")}
      title={t("chat.voice")}
      onClick={handleClick}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        <rect
          x="5.5"
          y="1"
          width="5"
          height="8.5"
          rx="2.5"
          fill="currentColor"
        />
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
