import type { ClippyEvent } from "../clippy-events";
import type { Animation } from "./clippy-animations";

// A running animation is only replaced by one that is at least as important
enum Level {
  Idle,
  Hint,
  Event,
  Final,
}

type Reaction = {
  // Played one after the other. An array inside is a random choice.
  steps: Array<string | string[]>;
  level: Level;
  // Stop the last one after this time instead of playing it to its end
  length?: number;
};

const REACTIONS: Record<ClippyEvent, Reaction> = {
  appear: { steps: ["Show", ["Greeting", "Wave"]], level: Level.Event },
  attention: { steps: ["GetAttention"], level: Level.Event },
  // The bicycle and the paper are gone after this time. The last pictures of the
  // animation show Clippy once more, shrinking to nothing.
  goodBye: { steps: ["GoodBye"], level: Level.Final, length: 4000 },
  // The speech bubble is above the character
  openBubble: { steps: ["GestureUp"], level: Level.Hint },
  closeBubble: { steps: ["GestureDown"], level: Level.Hint },
  typing: { steps: [["LookUp", "LookUpRight"]], level: Level.Hint },
  listening: { steps: ["Hearing 1"], level: Level.Event },
  searching: { steps: ["Searching"], level: Level.Event },
  answer: { steps: ["Explain"], level: Level.Event },
  aborted: { steps: ["IdleEyeBrowRaise"], level: Level.Event },
  error: { steps: ["Alert"], level: Level.Event },
  newChat: { steps: ["GetAttention"], level: Level.Event },
  restoreChat: { steps: ["Print"], level: Level.Event },
  deleteChat: { steps: ["EmptyTrash"], level: Level.Event },
  saved: { steps: ["Save"], level: Level.Event },
  connected: { steps: ["Congratulate"], level: Level.Event },
  disconnected: { steps: ["EmptyTrash"], level: Level.Event },
  // Clippy waves and turns into an exclamation mark
  update: { steps: ["Wave"], level: Level.Event },
  checkUpdates: { steps: ["CheckingSomething"], level: Level.Event },
  viewChats: { steps: ["Searching"], level: Level.Hint },
  viewAppearance: { steps: ["GestureUp"], level: Level.Hint },
  viewProvider: { steps: ["Processing"], level: Level.Hint },
  viewParameters: { steps: ["GetWizardy"], level: Level.Hint },
  viewAbout: { steps: [["Explain", "GetTechy"]], level: Level.Hint },
};

const THINKING_KEYS = [
  "Thinking",
  "Processing",
  "Searching",
  "CheckingSomething",
  "SendMail",
];
const RESPONDING_KEYS = ["Writing"];

// "Left" and "right" in the names are Clippy's own, so they are mirrored on
// the screen. Starts at the right and goes clockwise in steps of 45 degrees.
const LOOK_KEYS = [
  "LookLeft",
  "LookDownLeft",
  "LookDown",
  "LookDownRight",
  "LookRight",
  "LookUpRight",
  "LookUp",
  "LookUpLeft",
];
const GESTURE_KEYS: Record<string, string> = {
  LookLeft: "GestureLeft",
  LookDown: "GestureDown",
  LookRight: "GestureRight",
  LookUp: "GestureUp",
};

const REST_KEY = "Default";
const SNOOZE_KEY = "IdleSnooze";

// From this pause between two idle animations on (in seconds), the character
// is meant to be calm and leaves out small gestures as well
const CALM_PAUSE = 180;
export const SNOOZE_AFTER = 5 * 60 * 1000;
const SNOOZE_CHANCE = 0.6;
const LOOK_CHANCE = 0.35;
const GESTURE_CHANCE = 0.2;
// The mouse has to be this far away, and to have moved this far since the
// last look, to be interesting
const MIN_CURSOR_DISTANCE = 100;
const MIN_CURSOR_MOVE = 40;
// The pictures repeat themselves. An animation is replaced this long before
// its end, or its first picture would flash up again while the next one is
// put on screen: for the arrival on the bicycle that is an empty picture.
// Shorter than the last picture is shown, so nothing is missing.
const END_MARGIN = 50;
const MAX_END_MARGIN_SHARE = 0.2;
// Animations that are cut off earlier, in milliseconds. After Clippy has
// arrived on the bicycle and stands there, the pictures show him vanish to a
// pair of eyes and grow again. He simply stays where he is instead.
const ENDS_EARLY: Record<string, number> = {
  Greeting: 3490,
};

export type Offset = { x: number; y: number };

export type AnimatorOptions = {
  animations: Record<string, Animation>;
  // Shown after "goodBye"
  emptyAnimation: Animation;
  // Mouse position relative to the character
  getCursorOffset: () => Promise<Offset | null>;
};

/**
 * Get the animation that looks in the direction of a point on the screen
 */
export function getLookKey({ x, y }: Offset): string {
  const eighth = Math.round(Math.atan2(y, x) / (Math.PI / 4));

  return LOOK_KEYS[(eighth + 8) % 8];
}

/**
 * Decides which animation Clippy shows. There is one timer for everything, so
 * reactions, busy loops and idle animations never cut each other off by
 * accident.
 */
export class ClippyAnimator {
  private listener: ((animation: Animation) => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private level = Level.Idle;
  private currentKey = "";
  private busyKeys: string[] | null = null;
  // Seconds between two idle animations, 0 for never
  private pause = 60;
  private lastActivity = 0;
  private lastCursor: Offset | null = null;
  // Changes with every step, to notice that an async answer came too late
  private generation = 0;

  constructor(private options: AnimatorOptions) {}

  public start(listener: (animation: Animation) => void) {
    this.stop();
    this.listener = listener;
    this.react("appear");
  }

  public stop() {
    this.listener = null;
    this.level = Level.Idle;
    this.clear();
  }

  public setPause(pause: number) {
    if (pause === this.pause) {
      return;
    }

    this.pause = pause;

    // Start the pause over with its new length
    if (this.currentKey === REST_KEY) {
      this.next();
    }
  }

  /**
   * React to something that happened in the app
   */
  public react(event: ClippyEvent) {
    const { steps, level, length } = REACTIONS[event];

    // Back again, for example after another program was full screen
    if (event === "appear") {
      this.level = Level.Idle;
    }

    // Small gestures, for example when changing tabs, are left out
    if (level === Level.Hint && (!this.pause || this.pause >= CALM_PAUSE)) {
      return;
    }

    this.run(
      steps.map((step) => (Array.isArray(step) ? this.pick(step) : step)),
      level,
      length,
    );
  }

  /**
   * Play the animation an answer asked for
   */
  public playKey(key: string) {
    if (this.options.animations[key]) {
      this.run([key], Level.Event);
    }
  }

  /**
   * Keep Clippy busy while an answer is on its way
   */
  public setBusy(state: "thinking" | "responding" | null) {
    if (state === "thinking") {
      this.busyKeys = THINKING_KEYS;

      // The question was just sent, that is more important than a reaction
      if (this.level < Level.Final) {
        this.level = Level.Idle;
        this.lastActivity = Date.now();
        this.next();
      }
    } else {
      // What is running now may finish
      this.busyKeys = state === "responding" ? RESPONDING_KEYS : null;
    }
  }

  private run(keys: string[], level: Level, length?: number) {
    if (!this.listener || level < this.level) {
      return;
    }

    this.level = level;
    this.lastActivity = Date.now();
    this.playAll(keys, length);
  }

  private playAll([key, ...rest]: string[], length?: number) {
    if (rest.length > 0) {
      this.show(key, () => this.playAll(rest, length));
    } else {
      this.show(key, () => this.next(), length);
    }
  }

  private show(key: string, onEnd: () => void, length?: number) {
    const animation = this.options.animations[key];

    this.clear();
    this.currentKey = key;
    this.listener?.(animation);
    this.timer = setTimeout(
      onEnd,
      length ??
        ENDS_EARLY[key] ??
        animation.length -
          Math.min(END_MARGIN, animation.length * MAX_END_MARGIN_SHARE),
    );
  }

  private clear() {
    clearTimeout(this.timer);
    this.generation++;
  }

  /**
   * An animation has ended: go on being busy, or rest until the next idle one
   */
  private next() {
    if (!this.listener) {
      return;
    }

    if (this.level === Level.Final) {
      this.clear();
      this.listener(this.options.emptyAnimation);
      return;
    }

    this.level = Level.Idle;

    if (this.busyKeys) {
      this.playAll([this.pick(this.busyKeys)]);
    } else {
      this.show(REST_KEY, () => this.playIdle(), this.pause * 1000);

      if (!this.pause) {
        this.clear();
      }
    }
  }

  private async playIdle() {
    const generation = this.generation;
    let key: string | undefined;

    if (
      Date.now() - this.lastActivity > SNOOZE_AFTER &&
      Math.random() < SNOOZE_CHANCE
    ) {
      key = SNOOZE_KEY;
    } else if (Math.random() < LOOK_CHANCE) {
      key = await this.getCursorKey();
    }

    // Something else started while asking for the mouse position
    if (generation !== this.generation) {
      return;
    }

    this.playAll([
      key ||
        this.pick(
          Object.keys(this.options.animations).filter(
            (k) => k.startsWith("Idle") && k !== SNOOZE_KEY,
          ),
        ),
    ]);
  }

  private async getCursorKey(): Promise<string | undefined> {
    const offset = await this.options.getCursorOffset().catch((): null => null);

    if (!offset || Math.hypot(offset.x, offset.y) < MIN_CURSOR_DISTANCE) {
      return undefined;
    }

    const last = this.lastCursor;

    if (
      last &&
      Math.hypot(offset.x - last.x, offset.y - last.y) < MIN_CURSOR_MOVE
    ) {
      return undefined;
    }

    this.lastCursor = offset;

    const key = getLookKey(offset);

    return (Math.random() < GESTURE_CHANCE && GESTURE_KEYS[key]) || key;
  }

  /**
   * Pick a random key, but not the current one if there is a choice
   */
  private pick(keys: string[]): string {
    const others = keys.filter((key) => key !== this.currentKey);
    const choice = others.length ? others : keys;

    return choice[Math.floor(Math.random() * choice.length)];
  }
}
