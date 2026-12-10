import { useEffect, useRef, useState } from "react";
import { useDictationSetting } from "./dictation-settings";

/** Plays the Dictation Line in `player`, at the Learner's speed. */
export function useLinePlayer() {
  const player = useRef<HTMLAudioElement>(null);
  const speed = useDictationSetting("speed");
  /** Whether the Learner has pressed play: from then on a new line plays by itself. */
  const [started, setStarted] = useState(false);
  /** Whether the line's audio would not load. */
  const [failed, setFailed] = useState(false);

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
    return () => audio?.pause();
  }, []);

  /** Plays the line from its start, loading it again if that failed before. */
  function play() {
    const audio = player.current;
    if (!audio) return;
    if (audio.error) audio.load();
    audio.currentTime = 0;
    audio.play().catch((error: unknown) => {
      // Any other reason, such as another line taking over, is no fault of the file.
      if (error instanceof DOMException && error.name === "NotSupportedError") setFailed(true);
    });
  }

  /** Plays the line for the Learner, who pressed to hear it. */
  function listen() {
    setStarted(true);
    setFailed(false);
    play();
  }

  /** Plays a line just shown, unless the Learner has yet to press play. */
  function playNewLine() {
    if (started) play();
  }

  /** Falls silent and forgets how the line went, as the Learner leaves it. */
  function leaveLine() {
    player.current?.pause();
    setFailed(false);
  }

  return { player, started, failed, listen, playNewLine, leaveLine, onError: () => setFailed(true) };
}
