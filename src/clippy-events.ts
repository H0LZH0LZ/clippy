/**
 * Moments Clippy reacts to with an animation. Used by the main process and
 * the renderer.
 */
export type ClippyEvent =
  | "appear"
  | "attention"
  | "goodBye"
  | "openBubble"
  | "closeBubble"
  | "typing"
  | "listening"
  | "searching"
  | "answer"
  | "aborted"
  | "error"
  | "newChat"
  | "restoreChat"
  | "deleteChat"
  | "saved"
  | "connected"
  | "disconnected"
  | "checkUpdates"
  | "update"
  | "viewChats"
  | "viewAppearance"
  | "viewProvider"
  | "viewParameters"
  | "viewAbout";

// Length of the "GoodBye" animation plus a short pause
export const GOOD_BYE_TIME = 4700;
