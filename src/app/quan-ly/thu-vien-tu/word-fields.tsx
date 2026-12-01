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
import { partOfSpeechLabel } from "@/app/hoc/tu-vung/labels";
import { PARTS_OF_SPEECH, type LibraryWordInput } from "@/core";
import { WORD_FIELD_LABELS } from "./word-form";

const PART_OF_SPEECH_ITEMS = PARTS_OF_SPEECH.map((value) => ({
  value,
  label: partOfSpeechLabel(value),
}));

type Field = keyof LibraryWordInput;

/**
 * The term and part of speech of a Library Word, submitted with their form
 * as `term` and `partOfSpeech`.
 */
export function TermFields({
  word,
  disabled,
  onChange,
}: {
  word?: Partial<LibraryWordInput>;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        field="term"
        word={word}
        disabled={disabled}
        onChange={onChange}
        placeholder="Ví dụ: agenda"
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="word-partOfSpeech">{WORD_FIELD_LABELS.partOfSpeech}</Label>
        <Select
          name="partOfSpeech"
          items={PART_OF_SPEECH_ITEMS}
          defaultValue={word?.partOfSpeech ?? null}
          disabled={disabled}
          required
          onValueChange={() => onChange?.()}
        >
          <SelectTrigger id="word-partOfSpeech" className="w-full">
            <SelectValue placeholder="Chọn loại từ" />
          </SelectTrigger>
          <SelectContent>
            {PART_OF_SPEECH_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/**
 * The meaning, IPA and example of a Library Word, submitted with their
 * form under their LibraryWordInput names.
 */
export function ContentFields({
  word,
  disabled,
  onChange,
}: {
  word?: Partial<LibraryWordInput>;
  disabled?: boolean;
  onChange?: () => void;
}) {
  const props = { word, disabled, onChange };
  return (
    <div className="flex flex-col gap-4">
      <TextField field="meaning" {...props} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField field="ipaUk" {...props} placeholder="/ˈædʒ.en.də/" />
        <TextField field="ipaUs" {...props} placeholder="/əˈdʒen.də/" />
      </div>
      <TextField field="example" {...props} />
      <TextField field="exampleTranslation" {...props} />
    </div>
  );
}

function TextField({
  field,
  word,
  disabled,
  onChange,
  placeholder,
}: {
  field: Field;
  word?: Partial<LibraryWordInput>;
  disabled?: boolean;
  onChange?: () => void;
  placeholder?: string;
}) {
  const id = `word-${field}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{WORD_FIELD_LABELS[field]}</Label>
      <Input
        id={id}
        name={field}
        required
        maxLength={300}
        defaultValue={word?.[field]}
        disabled={disabled}
        placeholder={placeholder}
        onChange={onChange}
      />
    </div>
  );
}
