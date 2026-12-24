import { useSystemDark } from "../system-theme";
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
import {
  BubbleColor,
  CHAT_WINDOW_MIN_HEIGHT,
  getBubbleAppearance,
} from "../../sharedState";

// Asked for by views that should use all the room there is. The main
// process caps it at the largest size the bubble may have.
const FULL_HEIGHT = 10000;

// The bubble glides to a new height instead of jumping there
const RESIZE_MS_MIN = 140;
const RESIZE_MS_MAX = 280;
// While an answer comes in, the window grows in steps of this many pixels.
// The bubble inside moves smoothly; the window itself is resized rarely,
// because every resize of a see-through window can flicker.
const WINDOW_STEP = 72;
// Wait this long before the window shrinks, so the bubble can glide first
const SHRINK_DELAY_MS = RESIZE_MS_MAX + 40;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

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
    return {
      fill: `rgba(${BUBBLE_RGB[color]}, ${opacity})`,
      bar: "transparent",
    };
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
  // The bubble hangs below the character: the tail is at the top
  isBelow: boolean,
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

  // The same outline upside down. That also turns the corners the other way.
  const y = (value: number) => (isBelow ? height - value : value);
  const arc = `A ${r} ${r} 0 0 ${isBelow ? 0 : 1}`;

  return [
    `M ${left + r} ${y(top)}`,
    `H ${right - r}`,
    `${arc} ${right} ${y(top + r)}`,
    `V ${y(bottom - r)}`,
    `${arc} ${right - r} ${y(bottom)}`,
    `H ${tailRight}`,
    `L ${tipX} ${y(tipY)}`,
    `L ${tailLeft} ${y(bottom)}`,
    `H ${left + r}`,
    `${arc} ${left} ${y(bottom - r)}`,
    `V ${y(top + r)}`,
    `${arc} ${left + r} ${y(top)}`,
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
  const { setIsChatWindowOpen, startNewChat, messages, status, isModelLoaded } =
    useChat();
  const { settings } = useSharedState();
  const { t } = useTranslation();
  const isSystemDark = useSystemDark();
  const { color: bubbleColor, transparency } = getBubbleAppearance(
    settings,
    isSystemDark,
  );
  const isGlass = bubbleColor === "darkgray";
  const border = BUBBLE_BORDER[bubbleColor];
  const { fill, bar } = getBubbleFill(bubbleColor, transparency);
  const palette = {
    ...BUBBLE_PALETTES[bubbleColor],
    "--bubble-bg": fill,
    "--bubble-bar": bar,
    "--bubble-border": `${border}px`,
  };
  // Below the character if it sits in the upper half of the screen
  const [isBelow, setIsBelow] = useState(false);
  const frameClass = `speech-bubble-frame is-${bubbleColor}${isGlass ? " is-glass" : ""}${isBelow ? " is-below" : ""}`;
  // Distance of the tip of the tail from the right edge, see getBubbleTail()
  const [tail, setTail] = useState(77);

  useEffect(() => {
    clippyApi.getBubbleTail().then(setTail);
    clippyApi.offBubbleTail();
    clippyApi.onBubbleTail(setTail);

    return () => clippyApi.offBubbleTail();
  }, []);

  useEffect(() => {
    clippyApi.getBubbleBelow().then(setIsBelow);
    clippyApi.offBubbleBelow();
    clippyApi.onBubbleBelow(setIsBelow);

    return () => clippyApi.offBubbleBelow();
  }, []);

  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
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

  const radius = CORNER_RADIUS[bubbleColor] + border / 2;
  const isBusy = status !== "idle";

  // Sizes change many times per second while an answer comes in. They are
  // kept out of the React state and applied to the elements directly, so
  // the chat is not rendered again for every frame of the movement.
  const size = useRef({
    // Of the window
    width: 0,
    frameHeight: 0,
    // What the content of the chat would like to have
    needed: 0,
    // The height the bubble is drawn with right now and where it is going
    shown: 0,
    from: 0,
    target: 0,
    startedAt: 0,
    duration: 0,
    frame: 0,
    // Last height asked for from the main process
    requested: 0,
    shrinkTimer: 0,
  });
  const look = useRef({ border, radius, tail, isBelow, isChat, isBusy });
  look.current = { border, radius, tail, isBelow, isChat, isBusy };

  const getView = useCallback(
    () => frameRef.current?.ownerDocument.defaultView || currentWindow,
    [currentWindow],
  );

  // Draw the bubble with the given height, standing on the bottom edge of
  // its window, or hanging from the top edge if it is below the character
  const draw = useCallback((height: number) => {
    const { width } = size.current;
    const stage = stageRef.current;
    const shape = shapeRef.current;
    const path = pathRef.current;

    if (!stage || !shape || !path || width <= 0 || height <= 0) {
      return;
    }

    stage.style.height = `${height}px`;
    shape.setAttribute("width", `${width}`);
    shape.setAttribute("height", `${height}`);
    shape.setAttribute("viewBox", `0 0 ${width} ${height}`);
    path.setAttribute(
      "d",
      getBubblePath(
        width,
        height,
        look.current.border,
        look.current.radius,
        look.current.tail,
        look.current.isBelow,
      ),
    );
  }, []);

  // Move the bubble towards the height it should have
  const glide = useCallback(() => {
    const state = size.current;
    const view = getView();
    const wanted = look.current.isChat
      ? Math.max(state.needed, CHAT_WINDOW_MIN_HEIGHT)
      : state.frameHeight;
    // The bubble cannot be taller than its window
    const target = Math.round(Math.min(wanted, state.frameHeight));

    if (target <= 0 || state.width <= 0) {
      return;
    }

    // The chat has not been measured yet: wait instead of guessing a height
    if (look.current.isChat && state.needed <= 0) {
      return;
    }

    const stage = stageRef.current;

    // First appearance: no movement, just be there
    if (state.shown <= 0) {
      state.shown = target;
      state.target = target;
      draw(target);
      return;
    }

    if (target === state.target) {
      return;
    }

    state.from = state.shown;
    state.target = target;
    state.startedAt = 0;
    state.duration = Math.min(
      RESIZE_MS_MAX,
      RESIZE_MS_MIN + Math.abs(target - state.from) * 0.8,
    );

    const step = (now: number) => {
      if (!state.startedAt) {
        state.startedAt = now;
      }

      const progress = Math.min(1, (now - state.startedAt) / state.duration);

      state.shown =
        state.from + (state.target - state.from) * easeOut(progress);
      draw(state.shown);

      if (progress < 1) {
        state.frame = view.requestAnimationFrame(step);
      } else {
        state.frame = 0;
        state.shown = state.target;
        draw(state.shown);
        stage?.classList.remove("is-resizing");
      }
    };

    if (!state.frame) {
      stage?.classList.add("is-resizing");
      state.frame = view.requestAnimationFrame(step);
    }
  }, [draw, getView]);

  // Ask the main process for a window that fits the bubble
  const fitWindow = useCallback(() => {
    const state = size.current;
    const view = getView();
    const request = (height: number) => {
      view.clearTimeout(state.shrinkTimer);
      state.shrinkTimer = 0;

      if (height !== state.requested) {
        state.requested = height;
        clippyApi.resizeChatWindow(height);
      }
    };

    if (!look.current.isChat) {
      request(FULL_HEIGHT);
      return;
    }

    if (state.needed <= 0) {
      return;
    }

    const exact = Math.ceil(state.needed);

    if (look.current.isBusy) {
      // Only ever grow while the answer is written, and in large steps
      const stepped = Math.ceil(exact / WINDOW_STEP) * WINDOW_STEP;

      if (stepped > state.requested || state.requested === FULL_HEIGHT) {
        request(stepped);
      }

      return;
    }

    if (exact > state.requested) {
      request(exact);
    } else if (exact < state.requested && !state.shrinkTimer) {
      // Let the bubble glide down first, then take the room away
      state.shrinkTimer = view.setTimeout(() => {
        state.shrinkTimer = 0;
        request(Math.ceil(state.needed));
      }, SHRINK_DELAY_MS);
    }
  }, [getView]);

  // Follow the size of the window
  useEffect(() => {
    const frame = frameRef.current;

    if (!frame) {
      return;
    }

    const view = getView();
    const state = size.current;
    const update = () => {
      const widthChanged = state.width !== frame.clientWidth;

      state.width = frame.clientWidth;
      state.frameHeight = frame.clientHeight;
      glide();

      if (widthChanged && state.shown > 0) {
        draw(state.shown);
      }
    };

    update();

    const ObserverClass =
      (view as Window & typeof globalThis).ResizeObserver || ResizeObserver;
    const observer = new ObserverClass(update);
    observer.observe(frame);

    return () => {
      observer.disconnect();
      view.cancelAnimationFrame(state.frame);
      view.clearTimeout(state.shrinkTimer);
      state.frame = 0;
      state.shrinkTimer = 0;
    };
  }, [getView, glide, draw]);

  // Follow the height of the chat
  useEffect(() => {
    const frame = frameRef.current;
    const header = headerRef.current;
    const scroller = contentRef.current;
    const inner = innerRef.current;

    if (!isChat || !frame || !header || !scroller || !inner) {
      fitWindow();
      glide();
      return;
    }

    const view = getView();

    const measure = () => {
      // The bubble gets into its window a moment after it has been created
      if (!frame.isConnected) {
        return;
      }

      const frameStyle = view.getComputedStyle(frame);
      const stageStyle = stageRef.current
        ? view.getComputedStyle(stageRef.current)
        : frameStyle;
      const scrollerStyle = view.getComputedStyle(scroller);
      const chrome =
        parseFloat(stageStyle.paddingTop) +
        parseFloat(stageStyle.paddingBottom) +
        parseFloat(scrollerStyle.paddingTop) +
        parseFloat(scrollerStyle.paddingBottom) +
        // Bubble border, top and bottom
        border * 2;

      size.current.needed = Math.ceil(
        // With fractions, or a rounded height leaves room for a scrollbar
        header.getBoundingClientRect().height +
          (hintRef.current?.getBoundingClientRect().height || 0) +
          Math.max(inner.getBoundingClientRect().height, inner.scrollHeight) +
          chrome,
      );

      fitWindow();
      glide();
    };

    measure();

    const ObserverClass =
      (view as Window & typeof globalThis).ResizeObserver || ResizeObserver;
    const observer = new ObserverClass(measure);
    observer.observe(inner);
    // The menu is higher in the dark bubble
    observer.observe(header);

    if (hintRef.current) {
      observer.observe(hintRef.current);
    }

    return () => observer.disconnect();
  }, [isChat, getView, border, fitWindow, glide]);

  // When the answer is complete, the window is trimmed to the exact height
  useEffect(() => {
    fitWindow();
  }, [isBusy, fitWindow]);

  // A new color or tail position changes the outline, not the height
  useEffect(() => {
    if (size.current.shown > 0) {
      draw(size.current.shown);
    }
  }, [border, radius, tail, isBelow, draw]);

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
      <div className="speech-bubble-stage" ref={stageRef}>
        <svg className="speech-bubble-shape" ref={shapeRef} aria-hidden="true">
          <path ref={pathRef} />
        </svg>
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
    </div>
  );
}
