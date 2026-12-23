import Markdown from "react-markdown";
import { MessageRecord } from "../../types/interfaces";
import { getAnswerSource } from "../../sharedState";
import { useTranslation } from "../contexts/useTranslation";
import { CopyButton } from "./CopyButton";
import { DeleteButton } from "./DeleteButton";
import { SpeakButton } from "./SpeakButton";

export interface Message extends MessageRecord {
  id: string;
  content?: string;
  children?: React.ReactNode;
  createdAt: number;
  sender: "user" | "clippy";
}

export type MessageProps = {
  message: Message;
  // Missing if there is nothing to delete yet
  onDelete?: () => void;
  // While an answer is on its way
  isBusy?: boolean;
};

export function Message({ message, onDelete, isBusy = false }: MessageProps) {
  const { t } = useTranslation();
  const source =
    message.sender === "clippy"
      ? getAnswerSource(message.provider, message.model)
      : undefined;
  // Not while the answer is still being written
  const canCopy =
    message.sender === "clippy" &&
    !!message.content &&
    message.id !== "streaming";

  return (
    <div
      className={`message is-${message.sender}`}
      style={{ display: "flex", alignItems: "flex-start" }}
    >
      <div className="message-avatar" aria-hidden="true">
        {message.sender === "user" ? "?" : t("chat.avatarAi")}
      </div>
      <div className="message-content">
        {message.children ? (
          message.children
        ) : (
          <Markdown
            components={{
              a: ({ node, ...props }) => (
                <a target="_blank" rel="noopener noreferrer" {...props} />
              ),
              pre: ({ node, ...props }) => (
                <div className="code-block">
                  <pre {...props} />
                  {canCopy && (
                    <CopyButton
                      label={t("chat.copyCode")}
                      getText={(button) =>
                        button.parentElement
                          ?.querySelector("pre")
                          ?.textContent?.replace(/\n$/, "") || ""
                      }
                    />
                  )}
                </div>
              ),
            }}
          >
            {message.content}
          </Markdown>
        )}
        {(source || canCopy || onDelete) && (
          <div className="message-footer">
            <div className="message-provider">{source}</div>
            <div className="message-actions">
              {canCopy && (
                <>
                  <SpeakButton
                    messageId={message.id}
                    text={message.content || ""}
                  />
                  <CopyButton
                    label={t("chat.copyAnswer")}
                    getText={() => message.content || ""}
                  />
                </>
              )}
              {onDelete && (
                <DeleteButton disabled={isBusy} onDelete={onDelete} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
