"use client";

import { Volume2Icon } from "lucide-react";
import { useEffect } from "react";
import type { Accent } from "@/core";
import { Button } from "@/components/ui/button";
import { soundOn } from "@/components/sound-setting";

/** The one player every Word audio button shares, made on first use. */
let player: HTMLAudioElement | undefined;

/**
 * Plays `url`, cutting off any other audio this player was playing. While
 * `url` is still playing, clicking again does nothing, so quick clicks do
 * not make it stutter. A file that will not play is left silent.
 */
export function playAudio(url: string) {
  player ??= new Audio();
  if (player.src === url && !player.paused && !player.ended) return;
  if (player.src !== url) player.src = url;
  player.currentTime = 0;
  player.play().catch(() => {});
}

/** Says a Word's term in `accent`, unless the Learner turned sounds off or it has no audio there. */
export function sayWord(word: { audioUk: string | null; audioUs: string | null }, accent: Accent) {
  const url = accent === "uk" ? word.audioUk : word.audioUs;
  if (url && soundOn()) playAudio(url);
}

/**
 * Plays a Word's term in the accent the Learner chose in Cài đặt, and with
 * `autoPlay` also as soon as it shows, unless the Learner turned sounds off.
 * A click still plays it. Shows nothing while the Word has no audio in that
 * accent.
 */
export function WordAudioButton({
  word,
  accent,
  autoPlay = false,
  className,
}: {
  word: { audioUk: string | null; audioUs: string | null };
  accent: Accent;
  autoPlay?: boolean;
  className?: string;
}) {
  const url = accent === "uk" ? word.audioUk : word.audioUs;
  useEffect(() => {
    if (autoPlay) sayWord(word, accent);
    // The Word's audio is its url; the object itself may be new each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, url]);
  if (!url) return null;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      className={className}
      aria-label={accent === "uk" ? "Nghe giọng Anh-Anh" : "Nghe giọng Anh-Mỹ"}
      onClick={() => playAudio(url)}
    >
      <Volume2Icon />
    </Button>
  );
}
