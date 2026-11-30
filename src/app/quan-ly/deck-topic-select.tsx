"use client";

import { useState, useTransition } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const [value, setValue] = useState<string | null>(topicId);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const items = topics.map((topic) => ({ value: topic.id, label: topic.name }));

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
      <Select
        items={items}
        value={value}
        disabled={pending}
        onValueChange={(next) => {
          if (next) save(next);
        }}
      >
        <SelectTrigger
          aria-label={`Chủ đề của ${deckTitle}`}
          className="w-full min-w-44"
        >
          <SelectValue placeholder="Chưa chọn chủ đề" />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          Không lưu được chủ đề. Hãy thử lại.
        </p>
      )}
    </div>
  );
}
