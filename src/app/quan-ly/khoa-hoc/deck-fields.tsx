"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CuratedDeckDetails, Topic } from "@/core";
import { NO_TOPIC } from "./labels";

type Item = { value: string; label: string };

/**
 * A Curated Deck's title, level, Topic and description, submitted with their
 * form as `title`, `level`, `topicId` and `description`. `levels` are the
 * labels of the Course's scale.
 */
export function DeckFields({
  levels,
  topics,
  deck,
  disabled,
  onChange,
}: {
  levels: Item[];
  topics: Topic[];
  deck?: CuratedDeckDetails;
  disabled?: boolean;
  onChange?: () => void;
}) {
  const topicItems: Item[] = [
    { value: NO_TOPIC, label: "Không có chủ đề" },
    ...topics.map((topic) => ({ value: topic.id, label: topic.name })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="deck-title">Tiêu đề</Label>
        <Input
          id="deck-title"
          name="title"
          required
          maxLength={100}
          defaultValue={deck?.title}
          disabled={disabled}
          placeholder="Ví dụ: Môi trường và khí hậu"
          onChange={onChange}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Picker
          id="deck-level"
          label="Trình độ"
          name="level"
          placeholder="Chọn trình độ"
          items={levels}
          defaultValue={deck?.level}
          disabled={disabled}
          onChange={onChange}
        />
        <Picker
          id="deck-topic"
          label="Chủ đề"
          name="topicId"
          placeholder="Chọn chủ đề"
          items={topicItems}
          defaultValue={deck ? (deck.topicId ?? NO_TOPIC) : NO_TOPIC}
          disabled={disabled}
          onChange={onChange}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="deck-description">Mô tả</Label>
        <Textarea
          id="deck-description"
          name="description"
          rows={3}
          maxLength={300}
          defaultValue={deck?.description}
          disabled={disabled}
          placeholder="Một câu cho người học biết bộ từ này dùng vào việc gì."
          onChange={onChange}
        />
      </div>
    </div>
  );
}

function Picker({
  id,
  label,
  name,
  placeholder,
  items,
  defaultValue,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  name: string;
  placeholder: string;
  items: Item[];
  defaultValue?: string;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        name={name}
        items={items}
        defaultValue={defaultValue ?? null}
        disabled={disabled}
        required
        onValueChange={() => onChange?.()}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
