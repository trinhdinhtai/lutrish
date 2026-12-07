"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Accent, Rating, ReviewItem } from "@/core";
import { Ipa } from "@/app/ipa";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordDefinition } from "@/components/word-definition";
import { WordExample } from "@/components/word-example";
import { formatInterval } from "@/core/interval";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { rateAction } from "./actions";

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

  return (
    <div className="flex flex-1 flex-col gap-4">
      <section
        aria-live="polite"
        className="flex flex-1 flex-col items-center justify-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10"
      >
        <div className="flex items-center gap-1">
          <h1 lang="en" className="font-term text-4xl font-bold break-words">
            {word.term}
          </h1>
          <WordAudioButton word={word} accent={accent} />
        </div>
        {flipped && (
          <div className="flex flex-col items-center gap-4">
            <p className="text-muted-foreground">
              <Ipa word={word} accent={accent} />
              <span aria-hidden> · </span>
              <span className="italic">
                {partOfSpeechLabel(word.partOfSpeech)}
              </span>
            </p>
            <p className="text-2xl font-medium">{word.meaning}</p>
            <WordDefinition word={word} />
            <div className="flex flex-col gap-1 border-t pt-4">
              <p lang="en">
                <WordExample word={word} />
              </p>
              <p className="text-muted-foreground">{word.exampleTranslation}</p>
            </div>
          </div>
        )}
      </section>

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
        <Button
          size="lg"
          className="h-14 text-base"
          onClick={() => setFlipped(true)}
        >
          Lật thẻ
        </Button>
      )}
    </div>
  );
}
