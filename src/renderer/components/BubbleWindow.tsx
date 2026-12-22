import { useCallback } from "react";

import { clippyApi } from "../clippyApi";
import { Chat } from "./Chat";
import { Settings } from "./Settings";
import { useBubbleView } from "../contexts/BubbleViewContext";
import { Chats } from "./Chats";

/**
 * The chat window, drawn as a speech bubble with a tail that points down
 * towards the character.
 */
export function Bubble() {
  const { currentView, setCurrentView } = useBubbleView();
  const isChat = currentView === "chat";

  let content = null;
  let title = "";

  if (isChat) {
    content = <Chat />;
  } else if (currentView.startsWith("settings")) {
    content = <Settings onClose={() => setCurrentView("chat")} />;
    title = "Settings";
  } else if (currentView === "chats") {
    content = <Chats onClose={() => setCurrentView("chat")} />;
    title = "Chat history";
  }

  const handleSettingsClick = useCallback(() => {
    if (currentView.startsWith("settings")) {
      setCurrentView("chat");
    } else {
      setCurrentView("settings");
    }
  }, [setCurrentView, currentView]);

  const handleChatsClick = useCallback(() => {
    if (currentView === "chats") {
      setCurrentView("chat");
    } else {
      setCurrentView("chats");
    }
  }, [setCurrentView, currentView]);

  return (
    <div className="speech-bubble-frame">
      <div className="bubble-container speech-bubble">
        <div className="speech-bubble-header app-drag">
          <div className="speech-bubble-title">{title}</div>
          <div className="app-no-drag" style={{ display: "flex", gap: "2px" }}>
            <button onClick={handleChatsClick}>
              {currentView === "chats" ? "Back" : "Chats"}
            </button>
            <button onClick={handleSettingsClick}>
              {currentView.startsWith("settings") ? "Back" : "Settings"}
            </button>
            <button
              aria-label="Close"
              title="Close"
              onClick={() => clippyApi.toggleChatWindow()}
            >
              ✕
            </button>
          </div>
        </div>
        <div className={`speech-bubble-content${isChat ? " is-chat" : ""}`}>
          {content}
        </div>
      </div>
    </div>
  );
}
