import { useSyncExternalStore } from "react";

import type { Language } from "../i18n";
import { getSpokenText, splitForSpeech } from "../speech-text";

/**
 * Reads answers aloud with the voices of the system, one answer at a time.
 * Nothing is loaded and nothing leaves the computer for that.
 */

// Those that sound least artificial. Otherwise the first one is used.
const FAVORITE_VOICES: Record<Language, RegExp> = {
  de: /Stefan/,
  en: /Mark|Guy/,
};

const speech: SpeechSynthesis | undefined = window.speechSynthesis;
const listeners = new Set<() => void>();
let speakingId: string | undefined;
let run = 0;

function notify() {
  listeners.forEach((listener) => listener());
}

function setSpeaking(id: string | undefined) {
  if (id !== speakingId) {
    speakingId = id;
    notify();
  }
}

/**
 * Voices of online services are left out: they would send the text away
 */
function getVoices(): SpeechSynthesisVoice[] {
  return speech?.getVoices().filter((voice) => voice.localService) || [];
}

function pickVoice(language: Language): SpeechSynthesisVoice | undefined {
  const voices = getVoices();
  const matching = voices.filter((voice) =>
    voice.lang.toLowerCase().startsWith(language),
  );

  return (
    matching.find((voice) => FAVORITE_VOICES[language].test(voice.name)) ||
    matching.find((voice) => voice.default) ||
    matching[0] ||
    voices[0]
  );
}

export function speak(id: string, markdown: string, language: Language) {
  stopSpeaking();

  const voice = pickVoice(language);
  const pieces = splitForSpeech(getSpokenText(markdown));

  if (!speech || !voice || pieces.length === 0) {
    return;
  }

  const current = ++run;
  // What was canceled also ends, but by then another answer may be read
  const finish = () => {
    if (current === run) {
      setSpeaking(undefined);
    }
  };

  setSpeaking(id);
  pieces.forEach((piece, index) => {
    const utterance = new SpeechSynthesisUtterance(piece);

    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onerror = finish;

    if (index === pieces.length - 1) {
      utterance.onend = finish;
    }

    speech.speak(utterance);
  });
}

/**
 * @param id Only if this answer is being read
 */
export function stopSpeaking(id?: string) {
  if (id && id !== speakingId) {
    return;
  }

  run++;
  speech?.cancel();
  setSpeaking(undefined);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  speech?.addEventListener?.("voiceschanged", listener);

  return () => {
    listeners.delete(listener);
    speech?.removeEventListener?.("voiceschanged", listener);
  };
}

export function useIsSpeaking(id: string): boolean {
  return useSyncExternalStore(subscribe, () => speakingId === id);
}

/**
 * Some Linux systems have no voices. They are only known after a moment.
 */
export function useHasVoices(): boolean {
  return useSyncExternalStore(subscribe, () => getVoices().length > 0);
}
