import { useEffect, useRef, useState, useCallback } from "react";

import { Animation } from "../clippy-animations";
import { EMPTY_ANIMATION, animator } from "../clippy-animation-helpers";
import type { ClippyEvent } from "../../clippy-events";
import { clippyApi } from "../clippyApi";
import { stopSpeaking } from "../speech";
import { stopVoiceInput } from "../voice-timeout";
import { BubbleView, useBubbleView } from "../contexts/BubbleViewContext";
import { useChat } from "../contexts/ChatContext";
import { useDebugState } from "../contexts/DebugContext";
import { useSharedState } from "../contexts/SharedStateContext";
import { getAnimationPause } from "../../sharedState";

// Time before the first message can be sent
const WELCOME_TIME = 250;

const VIEW_EVENTS: Partial<Record<BubbleView, ClippyEvent>> = {
  chats: "viewChats",
  settings: "viewAppearance",
  "settings-general": "viewAppearance",
  "settings-appearance": "viewAppearance",
  "settings-provider": "viewProvider",
  "settings-parameters": "viewParameters",
  "settings-about": "viewAbout",
};

export function Clippy() {
  const { status, setStatus, setIsChatWindowOpen, isChatWindowOpen } =
    useChat();
  const { currentView, setCurrentView } = useBubbleView();
  const { enableDragDebug } = useDebugState();
  const { settings } = useSharedState();
  const pause = getAnimationPause(settings);
  const [animation, setAnimation] = useState<Animation>(EMPTY_ANIMATION);
  const wasOpen = useRef(isChatWindowOpen);

  const toggleChat = useCallback(() => {
    // The bubble always opens with the chat, not with the last view
    if (!isChatWindowOpen) {
      setCurrentView("chat");
    }

    setIsChatWindowOpen(!isChatWindowOpen);
  }, [isChatWindowOpen, setIsChatWindowOpen, setCurrentView]);

  useEffect(() => {
    clippyApi.offToggleBubble();
    clippyApi.onToggleBubble(toggleChat);

    return () => clippyApi.offToggleBubble();
  }, [toggleChat]);

  useEffect(() => {
    animator.setPause(pause);
  }, [pause]);

  // Whoever starts Clippy wants to chat. At sign-in only the character shows,
  // unless the settings say otherwise.
  useEffect(() => {
    clippyApi.isStartedByUser().then((isStartedByUser) => {
      if (isStartedByUser) {
        setIsChatWindowOpen(true);
      }
    });
  }, [setIsChatWindowOpen]);

  useEffect(() => {
    animator.start(setAnimation);

    clippyApi.offClippyEvent();
    clippyApi.onClippyEvent((event) => {
      if (event === "goodBye") {
        stopSpeaking();
      }

      animator.react(event);
    });

    return () => {
      clippyApi.offClippyEvent();
      animator.stop();
    };
  }, []);

  useEffect(() => {
    if (status === "welcome") {
      const timeout = window.setTimeout(() => setStatus("idle"), WELCOME_TIME);

      return () => window.clearTimeout(timeout);
    }

    animator.setBusy(
      status === "thinking" || status === "responding" ? status : null,
    );
  }, [status, setStatus]);

  useEffect(() => {
    if (wasOpen.current !== isChatWindowOpen) {
      wasOpen.current = isChatWindowOpen;
      animator.react(isChatWindowOpen ? "openBubble" : "closeBubble");

      if (!isChatWindowOpen) {
        stopVoiceInput();
      }
    }
  }, [isChatWindowOpen]);

  useEffect(() => {
    const event = VIEW_EVENTS[currentView];

    if (event) {
      animator.react(event);
    }
  }, [currentView]);

  return (
    <div>
      <div
        className="app-drag"
        style={{
          position: "absolute",
          height: "93px",
          width: "124px",
          backgroundColor: enableDragDebug ? "blue" : "transparent",
          opacity: 0.5,
          zIndex: 5,
        }}
      >
        <div
          className="app-no-drag"
          style={{
            position: "absolute",
            height: "80px",
            width: "45px",
            backgroundColor: enableDragDebug ? "red" : "transparent",
            zIndex: 10,
            right: "40px",
            top: "2px",
            cursor: "help",
          }}
          onClick={toggleChat}
        ></div>
      </div>
      <img
        className="app-no-select"
        src={animation.src}
        draggable={false}
        alt="Clippy"
      />
    </div>
  );
}
