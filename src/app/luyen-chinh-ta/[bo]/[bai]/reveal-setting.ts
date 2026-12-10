import { useSyncExternalStore } from "react";

// Whether a mistake in a Dictation Line shows the right word at once, as
// though the Learner had pressed Hiện đáp án. Off unless they turn it on;
// the choice stays in this browser.

const STORAGE_KEY = "flumii:dictation-reveal-now";
const listeners = new Set<() => void>();

function revealNow(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab may change it too.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether a mistake shows the right word at once, kept up to date as the Learner changes it. */
export function useRevealNow(): boolean {
  return useSyncExternalStore(subscribe, revealNow, () => false);
}

export function setRevealNow(on: boolean) {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, "on");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Without storage the choice cannot be kept.
  }
  listeners.forEach((listener) => listener());
}
