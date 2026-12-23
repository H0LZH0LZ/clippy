import Markdown from "react-markdown";
import { MessageRecord } from "../../types/interfaces";
import { ChatProvider, PROVIDER_LABELS } from "../../sharedState";
import { useTranslation } from "../contexts/useTranslation";
import { CopyButton } from "./CopyButton";

export interface Message extends MessageRecord {
  id: string;
  content?: string;
  children?: React.ReactNode;
  createdAt: number;
  sender: "user" | "clippy";
}

export function Message({ message }: { message: Message }) {
  const { t } = useTranslation();
  // Answers name the provider and model that wrote them
  const providerLabel =
    message.sender === "clippy" && message.provider
      ? PROVIDER_LABELS[message.provider as ChatProvider]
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
        {(providerLabel || canCopy) && (
          <div className="message-footer">
            <div className="message-provider">
              {providerLabel &&
              message.model &&
              message.model !== providerLabel
                ? `${providerLabel} · ${message.model}`
                : providerLabel}
            </div>
            {canCopy && (
              <CopyButton
                label={t("chat.copyAnswer")}
                getText={() => message.content || ""}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
