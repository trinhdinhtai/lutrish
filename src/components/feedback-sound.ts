import { useSyncExternalStore } from "react";

// Short tones for how an answer went, made with Web Audio so there is no
// file to load. The Learner can turn them off in Cài đặt; the choice stays
// in this browser.

export type FeedbackSound = "right" | "wrong" | "done";

/** Each sound's notes: frequency in Hz, start and length in seconds. */
const NOTES: Record<FeedbackSound, [number, number, number][]> = {
  right: [
    [880, 0, 0.12],
    [1318.5, 0.08, 0.22],
  ],
  wrong: [
    [233.1, 0, 0.16],
    [185, 0.12, 0.26],
  ],
  done: [
    [523.3, 0, 0.14],
    [659.3, 0.11, 0.14],
    [784, 0.22, 0.14],
    [1046.5, 0.33, 0.4],
  ],
};

const STORAGE_KEY = "lutrish:feedback-sound";
const listeners = new Set<() => void>();

function soundOn(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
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

/** Whether feedback sounds are on, as the Learner last set them. */
export function useFeedbackSoundOn(): boolean {
  return useSyncExternalStore(subscribe, soundOn, () => true);
}

export function setFeedbackSoundOn(on: boolean) {
  try {
    if (on) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, "off");
  } catch {
    // Without storage the choice cannot be kept.
  }
  listeners.forEach((listener) => listener());
}

/** The one audio context every sound shares, made on first use. */
let context: AudioContext | undefined;

/**
 * Plays `sound` unless the Learner turned sounds off; a wrong answer also
 * buzzes a phone that can. A browser that cannot play it stays silent.
 */
export function playFeedback(sound: FeedbackSound) {
  if (!soundOn()) return;
  if (sound === "wrong") navigator.vibrate?.(120);
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const now = context.currentTime;
    for (const [frequency, start, length] of NOTES[sound]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = sound === "wrong" ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      const at = now + start;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + length + 0.02);
    }
  } catch {
    // No Web Audio here.
  }
}
