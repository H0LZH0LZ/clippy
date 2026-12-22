import Markdown from "react-markdown";
import { MessageRecord } from "../../types/interfaces";
import { ChatProvider, PROVIDER_LABELS } from "../../sharedState";
import { useTranslation } from "../contexts/useTranslation";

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
            }}
          >
            {message.content}
          </Markdown>
        )}
        {message.searchSuggestions && (
          // Foreign HTML: no scripts, and links open in the browser
          <iframe
            className="search-suggestions"
            title={t("chat.searchSuggestions")}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={`<base target="_blank"><style>body{margin:0}</style>${message.searchSuggestions}`}
          />
        )}
        {providerLabel && (
          <div className="message-provider">
            {message.model && message.model !== providerLabel
              ? `${providerLabel} · ${message.model}`
              : providerLabel}
          </div>
        )}
      </div>
    </div>
  );
}
