import { useEffect, useRef, useState } from "react";

import { useTranslation } from "../contexts/useTranslation";

// How long the button confirms that it has worked
const CONFIRM_TIME = 1500;

type CopyButtonProps = {
  label: string;
  getText: (button: HTMLButtonElement) => string;
};

/**
 * Copies a text and shows a check mark for a moment
 */
export const CopyButton: React.FC<CopyButtonProps> = ({ label, getText }) => {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);
  const timer = useRef<number>(undefined);
  const title = isCopied ? t("chat.copied") : label;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleClick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;

    if (await copyText(getText(button), button.ownerDocument)) {
      setIsCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(
        () => setIsCopied(false),
        CONFIRM_TIME,
      );
    }
  };

  return (
    <button
      className={`copy-button${isCopied ? " is-copied" : ""}`}
      aria-label={title}
      title={title}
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
        {isCopied ? (
          <path d="M3.5 8.5l3 3 6-6.5" />
        ) : (
          <>
            <rect x="5.5" y="5.5" width="8" height="8.5" rx="1.5" />
            <path d="M10.5 5.5v-2A1.5 1.5 0 0 0 9 2H4a1.5 1.5 0 0 0-1.5 1.5V9A1.5 1.5 0 0 0 4 10.5h1.5" />
          </>
        )}
      </svg>
    </button>
  );
};

async function copyText(text: string, page: Document): Promise<boolean> {
  try {
    // The clipboard is only open to the window that has the focus, and the
    // bubble is a window of its own
    await page.defaultView!.navigator.clipboard.writeText(text);

    return true;
  } catch {
    const field = page.createElement("textarea");

    field.value = text;
    field.style.position = "fixed";
    field.style.opacity = "0";
    page.body.appendChild(field);
    field.select();

    const isCopied = page.execCommand("copy");

    field.remove();

    return isCopied;
  }
}
