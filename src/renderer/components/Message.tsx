import Markdown from "react-markdown";
import questionIcon from "../images/icons/question.png";
import defaultClippy from "../images/animations/Default.png";
import { MessageRecord } from "../../types/interfaces";
import { ChatProvider, PROVIDER_LABELS } from "../../sharedState";

export interface Message extends MessageRecord {
  id: string;
  content?: string;
  children?: React.ReactNode;
  createdAt: number;
  sender: "user" | "clippy";
}

export function Message({ message }: { message: Message }) {
  // Answers name the provider and model that wrote them
  const providerLabel =
    message.sender === "clippy" && message.provider
      ? PROVIDER_LABELS[message.provider as ChatProvider]
      : undefined;

  return (
    <div
      className="message"
      style={{ display: "flex", alignItems: "flex-start" }}
    >
      <img
        src={message.sender === "user" ? questionIcon : defaultClippy}
        alt={`${message.sender === "user" ? "You" : "Clippy"}`}
        style={{ width: "24px", height: "24px", marginRight: "8px" }}
      />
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
