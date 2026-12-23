import { useEffect, useRef, useState } from "react";

import { useTranslation } from "../contexts/useTranslation";

// How long the button waits for the second click
const CONFIRM_TIME = 3000;

type DeleteButtonProps = {
  disabled: boolean;
  onDelete: () => void;
};

/**
 * Deletes a question with its answer. That cannot be undone, so it asks for a
 * second click.
 */
export const DeleteButton: React.FC<DeleteButtonProps> = ({
  disabled,
  onDelete,
}) => {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const timer = useRef<number>(undefined);
  const title = t(isAsking ? "chat.deleteConfirm" : "chat.deleteMessage");

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleClick = () => {
    window.clearTimeout(timer.current);

    if (isAsking) {
      onDelete();
      return;
    }

    setIsAsking(true);
    timer.current = window.setTimeout(() => setIsAsking(false), CONFIRM_TIME);
  };

  return (
    <button
      className={`copy-button delete-button${isAsking ? " is-asking" : ""}`}
      aria-label={title}
      title={title}
      disabled={disabled}
      onClick={handleClick}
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
        <path d="M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.6 9h6.8l.6-9M6.6 7v4M9.4 7v4" />
      </svg>
      {isAsking && <span>{t("chat.deleteQuestion")}</span>}
    </button>
  );
};
