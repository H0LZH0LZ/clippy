import { useCallback, useEffect, useRef, useState } from "react";

import { clippyApi } from "../clippyApi";
import { animator } from "../clippy-animation-helpers";
import { Chat } from "./Chat";
import { Settings } from "./Settings";
import { UpdateHint } from "./UpdateHint";
import { BubbleView, useBubbleView } from "../contexts/BubbleViewContext";
import { useWindow } from "../contexts/WindowContext";
import { useChat } from "../contexts/ChatContext";
import { Chats } from "./Chats";
import { useSharedState } from "../contexts/SharedStateContext";
import { useTranslation } from "../contexts/useTranslation";
import { BubbleColor, getBubbleAppearance } from "../../sharedState";

// Asked for by views that should use all the room there is. The main
// process caps it at the largest size the bubble may have.
const FULL_HEIGHT = 10000;

// Fill color of each bubble as R, G, B. The dark one is mixed below. The transparency setting supplies
// the alpha, so every color fades by the same amount.
const BUBBLE_RGB: Record<Exclude<BubbleColor, "darkgray">, string> = {
  yellow: "255, 248, 220",
  white: "255, 255, 255",
};

// The "illustro" skin of Rainmeter is black. Its background picture is this
// opaque in the body and in the title, before the transparency is applied.
const SKIN_BODY_OPACITY = 140 / 255;
const SKIN_TITLE_OPACITY = 175 / 255;
// From this transparency on, the dark bubble looks exactly like the skin.
// Below, it gradually gets solid, which the skin never is.
const SKIN_FROM_TRANSPARENCY = 15;

/**
 * Colors of the bubble for a transparency in percent: its fill and the darker
 * bar that is drawn on top of it behind headings.
 */
export function getBubbleFill(color: BubbleColor, transparency: number) {
  const opacity = 1 - transparency / 100;

  if (color !== "darkgray") {
    return { fill: `rgba(${BUBBLE_RGB[color]}, ${opacity})`, bar: "transparent" };
  }

  // 0 like the skin, 1 solid
  const solid = Math.max(0, 1 - transparency / SKIN_FROM_TRANSPARENCY);
  const body = SKIN_BODY_OPACITY * opacity;
  const title = SKIN_TITLE_OPACITY * opacity;
  // The bar lies on the body, so it only adds what is missing for the title
  const bar = 1 - (1 - title) / (1 - body);
  const mix = (from: number, to: number) => from + (to - from) * solid;
  // Black bars would disappear on a solid black bubble
  const gray = Math.round(mix(0, 30));

  return {
    fill: `rgba(${gray}, ${gray}, ${gray}, ${mix(body, 1)})`,
    bar: `rgba(0, 0, 0, ${mix(bar, 0.5)})`,
  };
}

// Width of the outline per color, in pixels
const BUBBLE_BORDER: Record<BubbleColor, number> = {
  yellow: 1,
  white: 1,
  darkgray: 1,
};

// Geometry of the bubble shape. FRAME_PADDING and TAIL_HEIGHT match the
// padding of .speech-bubble-frame in Bubble.css.
const FRAME_PADDING = 4;
const TAIL_HEIGHT = 18;
const TAIL_WIDTH = 26;
const TAIL_TIP_OFFSET = 22;
// The corner runs parallel to the one of the "Close" button inside of it: its
// radius plus the gap in between. Both match --button-radius and --button-gap
// in Bubble.css.
const CORNER_RADIUS: Record<BubbleColor, number> = {
  yellow: 8 + 6,
  white: 8 + 6,
  darkgray: 4 + 3,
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
  tail: number,
) {
  const inset = FRAME_PADDING + border / 2;
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - FRAME_PADDING - TAIL_HEIGHT - border / 2;
  const r = Math.max(0, Math.min(radius, (bottom - top) / 2));
  // The tail stays on the straight part between the rounded corners
  const tailLeft = Math.max(
    left + r,
    Math.min(right - r - TAIL_WIDTH, width - tail - TAIL_TIP_OFFSET),
  );
  const tailRight = tailLeft + TAIL_WIDTH;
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
  const { color: bubbleColor, transparency } = getBubbleAppearance(settings);
  const isGlass = bubbleColor === "darkgray";
  const border = BUBBLE_BORDER[bubbleColor];
  const { fill, bar } = getBubbleFill(bubbleColor, transparency);
  const palette = {
    ...BUBBLE_PALETTES[bubbleColor],
    "--bubble-bg": fill,
    "--bubble-bar": bar,
    "--bubble-border": `${border}px`,
  };
  const frameClass = `speech-bubble-frame is-${bubbleColor}${isGlass ? " is-glass" : ""}`;
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  // Distance of the tip of the tail from the right edge, see getBubbleTail()
  const [tail, setTail] = useState(77);

  useEffect(() => {
    clippyApi.getBubbleTail().then(setTail);
    clippyApi.offBubbleTail();
    clippyApi.onBubbleTail(setTail);

    return () => clippyApi.offBubbleTail();
  }, []);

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
  const hintRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const isChat = currentView === "chat";
  const isSettings = currentView.startsWith("settings");

  let content = null;

  if (isChat) {
    content = <Chat />;
  } else if (isSettings) {
    content = <Settings onClose={() => setCurrentView("chat")} />;
  } else if (currentView === "chats") {
    content = <Chats onClose={() => setCurrentView("chat")} />;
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
        Math.ceil(
          header.offsetHeight +
            (hintRef.current?.offsetHeight || 0) +
            inner.scrollHeight +
            chrome,
        ),
      );
    };

    measure();

    const ObserverClass =
      (view as Window & typeof globalThis).ResizeObserver || ResizeObserver;
    const observer = new ObserverClass(measure);
    observer.observe(inner);

    if (hintRef.current) {
      observer.observe(hintRef.current);
    }

    return () => observer.disconnect();
  }, [isChat, currentWindow, border]);

  // The same buttons in every view, only the highlighted one changes
  const views: Array<{ view: BubbleView; label: string; isActive: boolean }> = [
    { view: "chat", label: t("bubble.chat"), isActive: isChat },
    {
      view: "chats",
      label: t("bubble.history"),
      isActive: currentView === "chats",
    },
    {
      view: "settings",
      label: t("bubble.settings"),
      isActive: isSettings,
    },
  ];

  // The old chat stays in the chat history
  const handleNewChatClick = useCallback(async () => {
    animator.react("newChat");
    setCurrentView("chat");
    await startNewChat();
    frameRef.current?.querySelector<HTMLElement>(".chat-input")?.focus();
  }, [startNewChat, setCurrentView]);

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
              // To the middle of the outline
              CORNER_RADIUS[bubbleColor] + border / 2,
              tail,
            )}
          />
        </svg>
      )}
      <div className="bubble-container speech-bubble">
        <div className="speech-bubble-top" ref={headerRef}>
          <div className="speech-bubble-header app-drag">
            <div className="speech-bubble-new">
              {isModelLoaded && (
                <button
                  className="new-chat-button app-no-drag"
                  title={t("bubble.newChatHint")}
                  // An answer that is still coming in belongs to the old chat
                  disabled={
                    status !== "idle" || (isChat && messages.length === 0)
                  }
                  onClick={handleNewChatClick}
                >
                  +<span> {t("menu.newChat")}</span>
                </button>
              )}
            </div>
            <div className="speech-bubble-actions app-no-drag">
              {views.map(({ view, label, isActive }) => (
                <button
                  key={view}
                  className={isActive ? "is-active" : undefined}
                  aria-current={isActive ? "page" : undefined}
                  // Clicking the current view again goes back to the chat
                  onClick={() => setCurrentView(isActive ? "chat" : view)}
                >
                  {label}
                </button>
              ))}
              <button
                className="close-button"
                aria-label={t("bubble.close")}
                title={t("bubble.close")}
                onClick={() => setIsChatWindowOpen(false)}
              >
                ✕
              </button>
            </div>
          </div>
        </div>
        <div className="update-hint-area" ref={hintRef}>
          <UpdateHint />
        </div>
        <div
          className={`speech-bubble-content${isChat ? " is-chat" : ""}${isSettings ? " is-settings" : ""}`}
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
