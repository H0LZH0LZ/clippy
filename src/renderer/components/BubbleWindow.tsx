import { useCallback, useEffect, useRef } from "react";

import { clippyApi } from "../clippyApi";
import { Chat } from "./Chat";
import { Settings } from "./Settings";
import { useBubbleView } from "../contexts/BubbleViewContext";
import { useWindow } from "../contexts/WindowContext";
import { Chats } from "./Chats";

// Asked for by views that should use all the room there is. The main
// process caps it at the largest size the bubble may have.
const FULL_HEIGHT = 10000;

/**
 * The chat window, drawn as a speech bubble with a tail that points down
 * towards the character. In the chat view the bubble is only as tall as
 * its content and grows upwards as the conversation gets longer.
 */
export function Bubble() {
  const { currentView, setCurrentView } = useBubbleView();
  const { currentWindow } = useWindow();
  const frameRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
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

  // Keep the window as tall as the bubble needs to be
  useEffect(() => {
    if (!isChat) {
      clippyApi.resizeChatWindow(FULL_HEIGHT);
      return;
    }

    const frame = frameRef.current;
    const header = headerRef.current;
    const scroller = contentRef.current;
    const inner = innerRef.current;

    if (!frame || !header || !scroller || !inner) {
      return;
    }

    const view = frame.ownerDocument.defaultView || currentWindow;

    const measure = () => {
      const frameStyle = view.getComputedStyle(frame);
      const scrollerStyle = view.getComputedStyle(scroller);
      const chrome =
        parseFloat(frameStyle.paddingTop) +
        parseFloat(frameStyle.paddingBottom) +
        parseFloat(scrollerStyle.paddingTop) +
        parseFloat(scrollerStyle.paddingBottom) +
        // Bubble border, top and bottom
        4;

      clippyApi.resizeChatWindow(
        Math.ceil(header.offsetHeight + inner.scrollHeight + chrome),
      );
    };

    measure();

    const ObserverClass =
      (view as Window & typeof globalThis).ResizeObserver || ResizeObserver;
    const observer = new ObserverClass(measure);
    observer.observe(inner);

    return () => observer.disconnect();
  }, [isChat, currentWindow]);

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
    <div className="speech-bubble-frame" ref={frameRef}>
      <div className="bubble-container speech-bubble">
        <div className="speech-bubble-header app-drag" ref={headerRef}>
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
        <div
          className={`speech-bubble-content${isChat ? " is-chat" : ""}`}
          ref={contentRef}
        >
          <div className="speech-bubble-inner" ref={innerRef}>
            {content}
          </div>
        </div>
      </div>
    </div>
  );
}
