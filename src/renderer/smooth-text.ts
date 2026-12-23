/**
 * Reveals streamed text at an even pace.
 *
 * Answers arrive in bursts: nothing for a moment, then several words at
 * once. Showing them as they come looks jerky. This keeps what has arrived
 * in a buffer and lets the visible part catch up a few characters per
 * frame, faster when the buffer is long, so the text flows steadily and
 * never falls far behind.
 */

// Higher values reveal more slowly. At 60 frames per second a backlog is
// worked off in roughly this many frames.
const CATCH_UP_FRAMES = 14;
// When the answer is complete the rest is shown faster
const FINISH_FRAMES = 6;
// Never wait longer than this for the rest of a finished answer
const MAX_FINISH_MS = 1500;

export type SmoothText = {
  // Replace the text that has arrived so far
  set: (text: string) => void;
  // Resolve when everything has been shown (or after a short time limit)
  finish: () => Promise<void>;
  // Stop without showing the rest
  cancel: () => void;
};

/**
 * How many characters to show after one more frame.
 *
 * @param shown Characters visible now
 * @param text Everything that has arrived
 * @param frames Frames in which the backlog should be worked off
 */
export function nextLength(shown: number, text: string, frames: number) {
  const backlog = text.length - shown;

  if (backlog <= 0) {
    return text.length;
  }

  let next = shown + Math.max(1, Math.ceil(backlog / frames));

  // Do not cut a character that is stored as a pair in half
  const code = text.charCodeAt(next - 1);

  if (code >= 0xd800 && code <= 0xdbff && next < text.length) {
    next += 1;
  }

  return Math.min(next, text.length);
}

/**
 * The part of the visible text that is still valid when the incoming text
 * changes, which happens once when a complete answer replaces the chunks.
 */
export function commonPrefixLength(a: string, b: string) {
  const limit = Math.min(a.length, b.length);
  let index = 0;

  while (index < limit && a.charCodeAt(index) === b.charCodeAt(index)) {
    index += 1;
  }

  return index;
}

export function createSmoothText(onShow: (text: string) => void): SmoothText {
  let text = "";
  let shown = 0;
  let frame = 0;
  let isFinishing = false;
  let finished: (() => void) | null = null;
  let timeLimit = 0;

  const stop = () => {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const done = () => {
    stop();
    clearTimeout(timeLimit);
    finished?.();
    finished = null;
  };

  const tick = () => {
    frame = 0;
    shown = nextLength(
      shown,
      text,
      isFinishing ? FINISH_FRAMES : CATCH_UP_FRAMES,
    );
    onShow(text.slice(0, shown));

    if (shown < text.length) {
      frame = requestAnimationFrame(tick);
    } else if (isFinishing) {
      done();
    }
  };

  const run = () => {
    if (!frame && shown < text.length) {
      frame = requestAnimationFrame(tick);
    }
  };

  return {
    set(next: string) {
      if (!next.startsWith(text)) {
        shown = Math.min(shown, commonPrefixLength(text, next));
      }

      text = next;
      run();
    },
    finish() {
      isFinishing = true;

      if (shown >= text.length) {
        return Promise.resolve();
      }

      return new Promise<void>((resolve) => {
        finished = resolve;
        // A hidden window gets no frames: do not hold the answer back
        timeLimit = window.setTimeout(() => {
          shown = text.length;
          onShow(text);
          done();
        }, MAX_FINISH_MS);
        run();
      });
    },
    cancel() {
      shown = text.length;
      done();
    },
  };
}
