import { useSyncExternalStore } from "react";

// Choices the Learner makes on a Dictation Lesson, kept in this browser.

/** What each choice is, and what it is until the Learner changes it. */
const DEFAULTS = {
  /** Whether a mistake shows the right word at once, as though they had pressed Hiện đáp án. */
  "reveal-now": false,
  /** Whether Nghe cả bài starts again from the first line once it reaches the end. */
  "repeat-lesson": false,
  /** Whether Cả bài scrolls to keep the line being played in sight. */
  "follow-line": true,
} as const;

export type DictationSetting = keyof typeof DEFAULTS;

const STORAGE_PREFIX = "flumii:dictation-";
const storageKey = (setting: DictationSetting) => STORAGE_PREFIX + setting;
const listeners = new Set<() => void>();

function read(setting: DictationSetting): boolean {
  try {
    const stored = localStorage.getItem(storageKey(setting));
    return stored === null ? DEFAULTS[setting] : stored === "on";
  } catch {
    return DEFAULTS[setting];
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab may change them too.
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(STORAGE_PREFIX)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether `setting` is on, kept up to date as the Learner changes it. */
export function useDictationSetting(setting: DictationSetting): boolean {
  return useSyncExternalStore(
    subscribe,
    () => read(setting),
    () => DEFAULTS[setting],
  );
}

export function setDictationSetting(setting: DictationSetting, on: boolean) {
  try {
    localStorage.setItem(storageKey(setting), on ? "on" : "off");
  } catch {
    // Without storage the choice cannot be kept.
  }
  listeners.forEach((listener) => listener());
}
