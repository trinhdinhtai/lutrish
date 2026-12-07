"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { Accent, Rating, ReviewItem } from "@/core";
import { Ipa } from "@/app/ipa";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordDefinition } from "@/components/word-definition";
import { ExampleBox } from "@/components/word-example";
import { formatInterval } from "@/core/interval";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { cn } from "@/lib/utils";
import { rateAction } from "./actions";

/**
 * One side of the Card. Both stack in one place and turn together; the
 * side facing away is hidden, so only one is ever seen.
 */
const face =
  "relative flex flex-col items-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10 backface-hidden";

/** Content over a face's FlipButton, so its own buttons stay on top. */
const onTop = "relative z-10";

/**
 * The whole of a face, so the Card can be turned from the keyboard and
 * named for a screen reader; its click is the Card's, caught above it.
 */
function FlipButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      data-flip
      aria-label={label}
      className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    />
  );
}

const ratings: { rating: Rating; label: string }[] = [
  { rating: "again", label: "Quên rồi" },
  { rating: "hard", label: "Mơ hồ" },
  { rating: "good", label: "Đã nhớ" },
  { rating: "easy", label: "Quá dễ" },
];

export function ReviewCard({ item, accent }: { item: ReviewItem; accent: Accent }) {
  const [flipped, setFlipped] = useState(false);
  /** Whether the Card turns with a flip; off for the reset after a rating. */
  const [animate, setAnimate] = useState(false);
  const [pending, startTransition] = useTransition();
  const { word } = item;

  function flip() {
    setAnimate(true);
    setFlipped((f) => !f);
  }

  function rate(rating: Rating) {
    if (pending) return;
    startTransition(async () => {
      await rateAction(item.wordId, rating);
      // The same Card can come straight back: start face down at once, so
      // its answer never shows on the way round.
      setAnimate(false);
      setFlipped(false);
    });
  }

  // Space or Enter turns the Card either way; 1–4 rate it.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      // Leave Space and Enter to another control in focus, such as a rating.
      const target = event.target as HTMLElement;
      const onOtherControl =
        target.closest("button, a, input, textarea, select") && !target.closest("[data-flip]");
      if ((event.key === " " || event.key === "Enter") && !onOtherControl) {
        event.preventDefault();
        flip();
      } else if (flipped && ["1", "2", "3", "4"].includes(event.key)) {
        rate(ratings[Number(event.key) - 1].rating);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const term = (
    <div className={cn(onTop, "flex items-center gap-1")}>
      <h1 lang="en" className="font-term text-4xl font-bold break-words">
        {word.term}
      </h1>
      <WordAudioButton word={word} accent={accent} />
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Both faces share one grid cell, so the Card is as tall as its back. */}
      <div className="flex flex-1 flex-col perspective-[1600px]">
        {/* A tap anywhere on the Card turns it, bar its own buttons and links.
            It is caught here: once turned, a tap lands on this, not on a face. */}
        <div
          onClick={(event) => {
            const target = event.target as HTMLElement;
            if (target.closest("a, button") && !target.closest("[data-flip]")) return;
            flip();
          }}
          className={cn(
            "grid flex-1 cursor-pointer transform-3d *:col-start-1 *:row-start-1",
            flipped && "rotate-y-180",
            animate && "transition-transform duration-500 ease-out motion-reduce:transition-none",
          )}
        >
          <section aria-hidden={flipped} inert={flipped} className={cn(face, "justify-center")}>
            {term}
            <FlipButton label="Lật thẻ" />
          </section>
          <section
            aria-hidden={!flipped}
            aria-live="polite"
            inert={!flipped}
            className={cn(face, "rotate-y-180 justify-center")}
          >
            <FlipButton label="Lật lại mặt trước" />
            {term}
            <div className={cn(onTop, "flex w-full flex-col items-center gap-4")}>
              <p className="text-muted-foreground">
                <Ipa word={word} accent={accent} />
                <span aria-hidden> · </span>
                <span className="italic">{partOfSpeechLabel(word.partOfSpeech)}</span>
              </p>
              <p className="w-full text-left text-2xl font-medium text-pretty">{word.meaning}</p>
              <div className="flex w-full flex-col gap-3">
                <WordDefinition word={word} />
                <ExampleBox word={word} />
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* The ratings keep their place face down too, hidden, so nothing
          jumps when the Card turns. */}
      <div
        className={cn("grid grid-cols-4 gap-2", !flipped && "invisible")}
        role="group"
        aria-label="Tự chấm"
        aria-hidden={!flipped}
        inert={!flipped}
      >
        {ratings.map(({ rating, label }, i) => (
          <Button
            key={rating}
            aria-label={`${label}, ôn lại sau ${formatInterval(item.intervals[rating])}`}
            aria-keyshortcuts={String(i + 1)}
            variant={rating === "again" ? "destructive" : "secondary"}
            disabled={pending}
            onClick={() => rate(rating)}
            className="h-16 flex-col items-stretch justify-center gap-1 rounded-xl px-2 text-left sm:px-3"
          >
            <span className="flex items-center justify-between gap-1">
              <span className="text-[13px] font-semibold whitespace-nowrap sm:text-sm">{label}</span>
              {/* Its key, for those with a keyboard. */}
              <Kbd
                aria-hidden
                className="hidden h-6 min-w-6 rounded-md bg-background text-sm font-semibold text-current shadow-[0_2px_0_0] shadow-foreground/15 ring-1 ring-foreground/15 sm:inline-flex"
              >
                {i + 1}
              </Kbd>
            </span>
            <span className="text-xs font-normal opacity-70 tabular-nums">
              {formatInterval(item.intervals[rating])}
            </span>
          </Button>
        ))}
      </div>

      {/* How to turn the Card, one line in one size whichever face is up. */}
      <p className="-mt-1 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
        <span className="sm:hidden">Chạm vào thẻ để {flipped ? "lật lại" : "lật thẻ"}</span>
        <span className="hidden items-center gap-1.5 sm:flex">
          Click hoặc ấn <Kbd>Space</Kbd> để {flipped ? "lật lại" : "lật thẻ"}
        </span>
      </p>
    </div>
  );
}
