"use client";

import { useState, useTransition } from "react";
import type { Topic } from "@/core";
import { setCuratedDeckTopicAction } from "./actions";

/**
 * Saves the Deck's Topic as soon as the Operator picks one, and goes back to
 * the saved Topic if that fails.
 */
export function DeckTopicSelect({
  slug,
  deckTitle,
  topicId,
  topics,
}: {
  slug: string;
  deckTitle: string;
  topicId: string | null;
  topics: Topic[];
}) {
  const [value, setValue] = useState(topicId ?? "");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function save(nextTopicId: string) {
    const previous = value;
    setValue(nextTopicId);
    setFailed(false);
    const formData = new FormData();
    formData.set("slug", slug);
    formData.set("topicId", nextTopicId);
    startTransition(async () => {
      try {
        await setCuratedDeckTopicAction(formData);
      } catch {
        setValue(previous);
        setFailed(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        aria-label={`Chủ đề của ${deckTitle}`}
        value={value}
        disabled={pending}
        onChange={(event) => save(event.currentTarget.value)}
        className="h-8 w-full min-w-40 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"
      >
        {value === "" && (
          <option value="" disabled>
            Chưa chọn chủ đề
          </option>
        )}
        {topics.map((topic) => (
          <option key={topic.id} value={topic.id}>
            {topic.name}
          </option>
        ))}
      </select>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          Không lưu được chủ đề. Hãy thử lại.
        </p>
      )}
    </div>
  );
}
