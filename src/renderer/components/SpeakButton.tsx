import { useTranslation } from "../contexts/useTranslation";
import { speak, stopSpeaking, useHasVoices, useIsSpeaking } from "../speech";

type SpeakButtonProps = {
  messageId: string;
  text: string;
};

/**
 * Reads an answer aloud, another click stops it
 */
export const SpeakButton: React.FC<SpeakButtonProps> = ({
  messageId,
  text,
}) => {
  const { t, language } = useTranslation();
  const isSpeaking = useIsSpeaking(messageId);
  const hasVoices = useHasVoices();
  const title = t(isSpeaking ? "chat.stopSpeaking" : "chat.speak");

  if (!hasVoices) {
    return null;
  }

  return (
    <button
      className={`copy-button speak-button${isSpeaking ? " is-speaking" : ""}`}
      aria-label={title}
      title={title}
      onClick={() =>
        isSpeaking
          ? stopSpeaking(messageId)
          : speak(messageId, text, language)
      }
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {isSpeaking ? (
          <rect x="4" y="4" width="8" height="8" rx="1" fill="currentColor" />
        ) : (
          <path d="M2 6v4h2.5L8 13V3L4.5 6zM10.5 5.8a3 3 0 0 1 0 4.4M12.3 3.8a6 6 0 0 1 0 8.4" />
        )}
      </svg>
    </button>
  );
};
