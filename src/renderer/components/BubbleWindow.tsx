import { useCallback, useEffect, useRef, useState } from "react";

import { clippyApi } from "../clippyApi";
import { animator } from "../clippy-animation-helpers";
import { Chat } from "./Chat";
import { Settings } from "./Settings";
import { useBubbleView } from "../contexts/BubbleViewContext";
import { useWindow } from "../contexts/WindowContext";
import { useChat } from "../contexts/ChatContext";
import { Chats } from "./Chats";
import { useSharedState } from "../contexts/SharedStateContext";
import { useTranslation } from "../contexts/useTranslation";
import { BubbleColor, MAX_BUBBLE_TRANSPARENCY } from "../../sharedState";

// Asked for by views that should use all the room there is. The main
// process caps it at the largest size the bubble may have.
const FULL_HEIGHT = 10000;

// Fill color of each bubble as R, G, B. The transparency setting supplies
// the alpha, so every color fades by the same amount.
const BUBBLE_RGB: Record<BubbleColor, string> = {
  yellow: "255, 248, 220",
  white: "255, 255, 255",
  darkgray: "34, 37, 43",
};

// Width of the outline per color, in pixels
const BUBBLE_BORDER: Record<BubbleColor, number> = {
  yellow: 1.5,
  white: 2,
  darkgray: 1,
};

// Geometry of the bubble shape. FRAME_PADDING and TAIL_HEIGHT match the
// padding of .speech-bubble-frame in Bubble.css.
const FRAME_PADDING = 4;
const TAIL_HEIGHT = 18;
const TAIL_WIDTH = 26;
const TAIL_RIGHT = 44;
const TAIL_TIP_OFFSET = 22;
const CORNER_RADIUS = 18;

/**
 * Outline of the bubble with its tail as one closed path. Drawing body and
 * tail as a single shape keeps the outline continuous and lets a see-through
 * fill stay even, with no overlapping layers.
 */
function getBubblePath(width: number, height: number, border: number) {
  const inset = FRAME_PADDING + border / 2;
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - FRAME_PADDING - TAIL_HEIGHT - border / 2;
  const r = Math.max(0, Math.min(CORNER_RADIUS, (bottom - top) / 2));
  const tailRight = right - TAIL_RIGHT;
  const tailLeft = tailRight - TAIL_WIDTH;
  const tipX = tailLeft + TAIL_TIP_OFFSET;
  const tipY = bottom + TAIL_HEIGHT;

  return [
    `M ${left + r} ${top}`,
    `H ${right - r}`,
    `A ${r} ${r} 0 0 1 ${right} ${top + r}`,
    `V ${bottom - r}`,
    `A ${r} ${r} 0 0 1 ${right - r} ${bottom}`,
    `H ${tailRight}`,
    `L ${tipX} ${tipY}`,
    `L ${tailLeft} ${bottom}`,
    `H ${left + r}`,
    `A ${r} ${r} 0 0 1 ${left} ${bottom - r}`,
    `V ${top + r}`,
    `A ${r} ${r} 0 0 1 ${left + r} ${top}`,
    "Z",
  ].join(" ");
}

// Colors of the bubble: fill, input fields, soft highlights and outline
const BUBBLE_PALETTES: Record<BubbleColor, Record<string, string>> = {
  // Fields share the warm tone of the selected tab; the accent is the same
  // muted brown as the scrollbar
  yellow: {
    "--bubble-field": "#f0e4b4",
    "--bubble-soft": "#f0e4b4",
    "--bubble-line": "#6d7078",
    "--bubble-ink": "#1f2430",
    "--bubble-muted": "#726a4d",
    "--bubble-accent": "#726a4d",
    "--bubble-accent-ink": "#ffffff",
    "--bubble-menu": "#f7eecb",
  },
  // Clean white with cool grays and a blue accent
  white: {
    "--bubble-field": "#ffffff",
    "--bubble-soft": "#edf1f7",
    "--bubble-line": "#b9c3d1",
    "--bubble-ink": "#1b2230",
    "--bubble-muted": "#667185",
    "--bubble-accent": "#2c5bd6",
    "--bubble-accent-ink": "#ffffff",
    "--bubble-menu": "#ffffff",
    "--bubble-primary": "#2c5bd6",
    "--bubble-primary-ink": "#ffffff",
  },
  darkgray: {
    "--bubble-field": "rgba(255, 255, 255, 0.09)",
    "--bubble-soft": "rgba(255, 255, 255, 0.16)",
    "--bubble-line": "rgba(255, 255, 255, 0.34)",
    "--bubble-ink": "#f5f7f9",
    "--bubble-muted": "rgba(255, 255, 255, 0.68)",
    // Warm amber accent on the dark glass
    "--bubble-accent": "#edb65c",
    "--bubble-accent-ink": "#14161a",
    "--bubble-menu": "#22252b",
  },
};

type SwapLabelProps = {
  label: string;
  activeLabel: string;
  isActive: boolean;
};

/**
 * A button label with two texts that keeps the width of the longer one.
 */
function SwapLabel({ label, activeLabel, isActive }: SwapLabelProps) {
  return (
    <span className="swap-label">
      <span aria-hidden={isActive}>{label}</span>
      <span aria-hidden={!isActive}>{activeLabel}</span>
    </span>
  );
}

/**
 * The chat window, drawn as a speech bubble with a tail that points down
 * towards the character. In the chat view the bubble is only as tall as
 * its content and grows upwards as the conversation gets longer.
 */
export function Bubble() {
  const { currentView, setCurrentView } = useBubbleView();
  const { currentWindow } = useWindow();
  const {
    setIsChatWindowOpen,
    startNewChat,
    messages,
    status,
    isModelLoaded,
  } = useChat();
  const { settings } = useSharedState();
  const { t } = useTranslation();
  const bubbleColor: BubbleColor =
    settings.bubbleColor && BUBBLE_PALETTES[settings.bubbleColor]
      ? settings.bubbleColor
      : "yellow";
  const isGlass = bubbleColor === "darkgray";
  const transparency = Math.min(
    MAX_BUBBLE_TRANSPARENCY,
    Math.max(0, settings.bubbleTransparency ?? 15),
  );
  const border = BUBBLE_BORDER[bubbleColor];
  const palette = {
    ...BUBBLE_PALETTES[bubbleColor],
    "--bubble-bg": `rgba(${BUBBLE_RGB[bubbleColor]}, ${1 - transparency / 100})`,
    "--bubble-border": `${border}px`,
  };
  const frameClass = `speech-bubble-frame${isGlass ? " is-glass" : ""}`;
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });

  // The shape is drawn to the exact size of the window
  useEffect(() => {
    const frame = frameRef.current;

    if (!frame) {
      return;
    }

    const view = frame.ownerDocument.defaultView || currentWindow;
    const update = () => {
      setFrameSize((previous) =>
        previous.width === frame.clientWidth &&
        previous.height === frame.clientHeight
          ? previous
          : { width: frame.clientWidth, height: frame.clientHeight },
      );
    };

    update();

    const ObserverClass =
      (view as Window & typeof globalThis).ResizeObserver || ResizeObserver;
    const observer = new ObserverClass(update);
    observer.observe(frame);

    return () => observer.disconnect();
  }, [currentWindow]);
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
    title = t("bubble.title.settings");
  } else if (currentView === "chats") {
    content = <Chats onClose={() => setCurrentView("chat")} />;
    title = t("bubble.title.chats");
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
        border * 2;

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
  }, [isChat, currentWindow, border]);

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

  // The old chat stays in the chat history
  const handleNewChatClick = useCallback(async () => {
    animator.react("newChat");
    await startNewChat();
    frameRef.current?.querySelector<HTMLElement>(".chat-input")?.focus();
  }, [startNewChat]);

  return (
    <div
      className={frameClass}
      ref={frameRef}
      style={palette as React.CSSProperties}
    >
      {frameSize.width > 0 && frameSize.height > 0 && (
        <svg
          className="speech-bubble-shape"
          width={frameSize.width}
          height={frameSize.height}
          viewBox={`0 0 ${frameSize.width} ${frameSize.height}`}
          aria-hidden="true"
        >
          <path d={getBubblePath(frameSize.width, frameSize.height, border)} />
        </svg>
      )}
      <div className="bubble-container speech-bubble">
        <div className="speech-bubble-header app-drag" ref={headerRef}>
          <div className="speech-bubble-title">
            {isChat && isModelLoaded ? (
              <button
                className="new-chat-button app-no-drag"
                title={t("bubble.newChatHint")}
                // An answer that is still coming in belongs to the old chat
                disabled={messages.length === 0 || status !== "idle"}
                onClick={handleNewChatClick}
              >
                + {t("menu.newChat")}
              </button>
            ) : (
              title
            )}
          </div>
          <div className="app-no-drag" style={{ display: "flex", gap: "2px" }}>
            <button onClick={handleChatsClick}>
              <SwapLabel
                label={t("bubble.chats")}
                activeLabel={t("bubble.back")}
                isActive={currentView === "chats"}
              />
            </button>
            <button onClick={handleSettingsClick}>
              <SwapLabel
                label={t("bubble.settings")}
                activeLabel={t("bubble.back")}
                isActive={currentView.startsWith("settings")}
              />
            </button>
            <button
              aria-label={t("bubble.close")}
              title={t("bubble.close")}
              onClick={() => setIsChatWindowOpen(false)}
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
