import { useEffect, useRef, useState } from "react";
import { setDictationSetting, useDictationSetting, type DictationValue } from "./dictation-settings";

/** The pause before a line plays again by itself. */
const REPEAT_GAP_MS = 1000;

/**
 * Plays the Dictation Line in `player`, at the Learner's speed. The first
 * time a line is heard it plays again by itself as often as they chose, a
 * second apart; that ends once they leave the line or press to hear it again.
 */
export function useLinePlayer() {
  const player = useRef<HTMLAudioElement>(null);
  const speed = useDictationSetting("speed");
  const autoRepeats = useDictationSetting("auto-repeats");
  /** Whether the Learner has pressed play: from then on a new line plays by itself. */
  const [started, setStarted] = useState(false);
  /** Whether the line's audio would not load. */
  const [failed, setFailed] = useState(false);
  /** Whether the line has been heard, so that pressing again plays it just once. */
  const heard = useRef(false);
  /** How many more times the line plays by itself. */
  const repeatsLeft = useRef(0);
  /** The timer of the next of those, while it waits. */
  const nextRepeat = useRef<number | null>(null);

  // The default too: the browser goes back to it whenever another line loads.
  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
  }, [speed]);

  // Next keeps a page left behind in the document, hidden, where its audio
  // would go on playing.
  useEffect(() => {
    const audio = player.current;
    return () => {
      stopWaiting();
      audio?.pause();
    };
  }, []);

  function stopWaiting() {
    if (nextRepeat.current !== null) window.clearTimeout(nextRepeat.current);
    nextRepeat.current = null;
  }

  /** Nothing was heard, so trying again repeats the line as the first time. */
  function fail() {
    heard.current = false;
    setFailed(true);
  }

  /** Plays the line from its start, loading it again if that failed before. */
  function play() {
    stopWaiting();
    const audio = player.current;
    if (!audio) return;
    if (audio.error) audio.load();
    audio.currentTime = 0;
    audio.play().catch((error: unknown) => {
      if (!(error instanceof DOMException)) return;
      if (error.name === "NotSupportedError") fail();
      // Nothing is heard until the Learner does something on the page, which
      // Ctrl alone does not count as: the line still waits for its first play.
      else if (error.name === "NotAllowedError") {
        heard.current = false;
        setStarted(false);
      }
      // Any other reason, such as another line taking over, is no fault of the file.
    });
  }

  /** Plays the line for the Learner, who pressed to hear it. */
  function listen() {
    repeatsLeft.current = heard.current ? 0 : autoRepeats;
    heard.current = true;
    setStarted(true);
    setFailed(false);
    play();
  }

  /** Plays a line just shown, unless the Learner has yet to press play. */
  function playNewLine() {
    if (started) listen();
  }

  /** Falls silent and forgets how the line went, as the Learner leaves it. */
  function leaveLine() {
    stopWaiting();
    player.current?.pause();
    heard.current = false;
    setFailed(false);
  }

  function onEnded() {
    if (repeatsLeft.current === 0) return;
    nextRepeat.current = window.setTimeout(() => {
      nextRepeat.current = null;
      // The Learner may have chosen no more repeats while it waited.
      if (repeatsLeft.current === 0) return;
      repeatsLeft.current -= 1;
      play();
    }, REPEAT_GAP_MS);
  }

  /** Counts afresh: from the line if it is being heard, or else from the next press. */
  function chooseAutoRepeats(count: DictationValue<"auto-repeats">) {
    setDictationSetting("auto-repeats", count);
    repeatsLeft.current = count;
    if (player.current?.paused && nextRepeat.current === null) heard.current = false;
  }

  return {
    player,
    started,
    failed,
    listen,
    playNewLine,
    leaveLine,
    chooseAutoRepeats,
    onEnded,
    onError: fail,
  };
}
