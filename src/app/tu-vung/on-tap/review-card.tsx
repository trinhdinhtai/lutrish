"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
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
  "flex flex-col items-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10 backface-hidden";

const ratings: { rating: Rating; label: string }[] = [
  { rating: "again", label: "Quên" },
  { rating: "hard", label: "Khó" },
  { rating: "good", label: "Được" },
  { rating: "easy", label: "Dễ" },
];

export function ReviewCard({ item, accent }: { item: ReviewItem; accent: Accent }) {
  const [flipped, setFlipped] = useState(false);
  const [pending, startTransition] = useTransition();
  const { word } = item;

  function rate(rating: Rating) {
    if (pending) return;
    startTransition(async () => {
      await rateAction(item.wordId, rating);
      // The same Card can come straight back, so start face down again.
      setFlipped(false);
    });
  }

  // Space flips the Card; 1–4 rate it.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!flipped && (event.key === " " || event.key === "Enter")) {
        event.preventDefault();
        setFlipped(true);
      } else if (flipped && ["1", "2", "3", "4"].includes(event.key)) {
        rate(ratings[Number(event.key) - 1].rating);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const term = (
    <div className="relative z-10 flex items-center gap-1">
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
        <div
          className={cn(
            "grid flex-1 transform-3d *:col-start-1 *:row-start-1",
            flipped && "rotate-y-180 transition-transform duration-500 ease-out motion-reduce:transition-none",
          )}
        >
          <section
            aria-hidden={flipped}
            inert={flipped}
            className={cn(face, "relative justify-center")}
          >
            {term}
            {/* The whole front is the way to turn the Card over. */}
            <button
              type="button"
              aria-label="Lật thẻ"
              onClick={() => setFlipped(true)}
              className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </section>
          <section
            aria-hidden={!flipped}
            aria-live="polite"
            inert={!flipped}
            className={cn(face, "rotate-y-180 justify-center")}
          >
            {term}
            <div className="flex w-full flex-col items-center gap-4">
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

      {flipped ? (
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Tự chấm">
          {ratings.map(({ rating, label }) => (
            <Button
              key={rating}
              aria-label={`${label}, ôn lại sau ${formatInterval(item.intervals[rating])}`}
              variant={rating === "again" ? "destructive" : "secondary"}
              disabled={pending}
              onClick={() => rate(rating)}
              className="h-14 flex-col gap-0 text-base"
            >
              {label}
              <span className="text-xs font-normal opacity-75 tabular-nums">
                {formatInterval(item.intervals[rating])}
              </span>
            </Button>
          ))}
        </div>
      ) : (
        // Where the ratings will be, so nothing jumps when the Card turns.
        <p className="flex h-14 items-center justify-center text-sm text-muted-foreground">
          <span>
            Nhớ nghĩa của từ rồi lật thẻ để kiểm tra
            <span className="hidden sm:inline">
              {" · "}
              <kbd className="font-sans">Space</kbd>
            </span>
          </span>
        </p>
      )}
    </div>
  );
}
