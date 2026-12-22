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

// Fill color of each bubble as R, G, B. The dark one is mixed below. The transparency setting supplies
// the alpha, so every color fades by the same amount.
const BUBBLE_RGB: Record<Exclude<BubbleColor, "darkgray">, string> = {
  yellow: "255, 248, 220",
  white: "255, 255, 255",
};

/**
 * The dark bubble is black like the skin it follows. When it gets solid, it
 * turns into a dark gray, or the black bars behind headings would disappear.
 */
function getBubbleRgb(color: BubbleColor, opacity: number) {
  if (color !== "darkgray") {
    return BUBBLE_RGB[color];
  }

  const gray = Math.round(30 * Math.max(0, (opacity - 0.38) / 0.62));

  return `${gray}, ${gray}, ${gray}`;
}

/**
 * Opacity of the bubble for a transparency in percent. The dark bubble looks
 * like the "illustro" skin of Rainmeter: there a transparency of 30% leaves
 * the black background 38% opaque. It still starts out solid at 0%.
 */
function getBubbleOpacity(color: BubbleColor, transparency: number) {
  const opacity = 1 - transparency / 100;

  return color === "darkgray"
    ? Math.max(0.15, Math.pow(opacity, 2.69))
    : opacity;
}

/**
 * Opacity of the darker bar behind headings. The less can be seen through the
 * bubble, the stronger it has to be to stand out.
 */
function getBarOpacity(opacity: number) {
  return 0.16 + 0.34 * Math.max(0, (opacity - 0.38) / 0.62);
}

// Width of the outline per color, in pixels
const BUBBLE_BORDER: Record<BubbleColor, number> = {
  yellow: 1.5,
  white: 1,
  darkgray: 1,
};

// Geometry of the bubble shape. FRAME_PADDING and TAIL_HEIGHT match the
// padding of .speech-bubble-frame in Bubble.css.
const FRAME_PADDING = 4;
const TAIL_HEIGHT = 18;
const TAIL_WIDTH = 26;
const TAIL_RIGHT = 44;
const TAIL_TIP_OFFSET = 22;
const CORNER_RADIUS: Record<BubbleColor, number> = {
  yellow: 18,
  white: 14,
  darkgray: 7,
};

/**
 * Outline of the bubble with its tail as one closed path. Drawing body and
 * tail as a single shape keeps the outline continuous and lets a see-through
 * fill stay even, with no overlapping layers.
 */
function getBubblePath(
  width: number,
  height: number,
  border: number,
  radius: number,
) {
  const inset = FRAME_PADDING + border / 2;
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - FRAME_PADDING - TAIL_HEIGHT - border / 2;
  const r = Math.max(0, Math.min(radius, (bottom - top) / 2));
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
  // The light theme of the Claude app: neutral grays, a nearly black main
  // button and a blue accent
  white: {
    "--bubble-field": "#ffffff",
    "--bubble-soft": "rgba(0, 0, 0, 0.05)",
    "--bubble-line": "rgba(0, 0, 0, 0.12)",
    "--bubble-ink": "rgba(0, 0, 0, 0.9)",
    "--bubble-muted": "rgba(0, 0, 0, 0.6)",
    "--bubble-accent": "#257de0",
    "--bubble-accent-ink": "#ffffff",
    "--bubble-menu": "#ffffff",
    "--bubble-primary": "#191919",
    "--bubble-primary-ink": "#ffffff",
  },
  darkgray: {
    // Text, accent and outline are the values of the "illustro" skin
    "--bubble-field": "rgba(255, 255, 255, 0.06)",
    "--bubble-soft": "rgba(255, 255, 255, 0.12)",
    "--bubble-line": "rgba(255, 255, 255, 0.26)",
    "--bubble-outline": "rgba(104, 104, 104, 0.31)",
    "--bubble-ink": "rgba(255, 255, 255, 0.8)",
    "--bubble-muted": "rgba(255, 255, 255, 0.6)",
    "--bubble-accent": "#ebaa00",
    "--bubble-accent-ink": "#14161a",
    "--bubble-menu": "#181818",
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
  const opacity = getBubbleOpacity(bubbleColor, transparency);
  const palette = {
    ...BUBBLE_PALETTES[bubbleColor],
    "--bubble-bg": `rgba(${getBubbleRgb(bubbleColor, opacity)}, ${opacity})`,
    "--bubble-bar": `rgba(0, 0, 0, ${getBarOpacity(opacity)})`,
    "--bubble-border": `${border}px`,
  };
  const frameClass = `speech-bubble-frame is-${bubbleColor}${isGlass ? " is-glass" : ""}`;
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
          <path
            d={getBubblePath(
              frameSize.width,
              frameSize.height,
              border,
              CORNER_RADIUS[bubbleColor],
            )}
          />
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
                +<span> {t("menu.newChat")}</span>
              </button>
            ) : (
              <span className="speech-bubble-title-text">{title}</span>
            )}
          </div>
          <div className="speech-bubble-actions app-no-drag">
            <div>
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
            </div>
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
