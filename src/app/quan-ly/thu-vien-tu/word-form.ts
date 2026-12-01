import {
  LibraryWordInputError,
  type LibraryWordInput,
} from "@/core";

/** What each field of a Library Word is called on screen. */
export const WORD_FIELD_LABELS: Record<keyof LibraryWordInput, string> = {
  term: "Từ",
  partOfSpeech: "Loại từ",
  meaning: "Nghĩa",
  ipaUk: "Phiên âm Anh – Anh",
  ipaUs: "Phiên âm Anh – Mỹ",
  example: "Câu ví dụ",
  exampleTranslation: "Dịch câu ví dụ",
};

const FIELDS = Object.keys(WORD_FIELD_LABELS) as (keyof LibraryWordInput)[];

/**
 * The Library Word a form of TermFields and ContentFields submitted, with
 * blanks for missing fields.
 */
export function wordFrom(formData: FormData): LibraryWordInput {
  return Object.fromEntries(
    FIELDS.map((field) => {
      const value = formData.get(field);
      return [field, typeof value === "string" ? value : ""];
    }),
  ) as LibraryWordInput;
}

/** Why a Library Word some Learner has a Card for can't be deleted. */
export const HAS_CARDS =
  "Người học đã có thẻ ôn tập cho từ này nên không xoá được.";

/** A LibraryWordInputError as the Operator reads it. */
export function wordInputMessage(error: LibraryWordInputError): string {
  const names = error.fields.map((f) => WORD_FIELD_LABELS[f].toLowerCase());
  return `Hãy điền ${names.join(", ")}.`;
}
