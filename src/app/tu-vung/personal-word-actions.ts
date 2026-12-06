"use server";

import { refresh } from "next/cache";
import {
  PersonalWordInputError,
  PersonalWordNotFoundError,
  WordExistsError,
  WordListNotFoundError,
  type PersonalWordInput,
} from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

/** A Word the Learner could save instead of writing the same one again. */
export type ExistingWord = {
  id: string;
  term: string;
  partOfSpeech: string;
  meaning: string;
  /** Whether it is one of the Learner's own Personal Words, not a Library Word. */
  mine: boolean;
};

export type PersonalWordFormState = {
  error: string | null;
  /** Set when the library or the Learner has the Word already. */
  existing?: ExistingWord;
  /** What the Learner sent, to show again when it could not be written. */
  values?: PersonalWordInput;
};

const FIELD_NAMES = {
  term: "từ",
  partOfSpeech: "loại từ",
  meaning: "nghĩa",
} as const;

function checkId(id: unknown): asserts id is string {
  if (typeof id !== "string") throw new Error("Invalid id");
}

function inputFrom(formData: FormData): PersonalWordInput {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    term: text("term"),
    partOfSpeech: text("partOfSpeech"),
    meaning: text("meaning"),
    ipaUk: text("ipaUk"),
    ipaUs: text("ipaUs"),
    example: text("example"),
    exampleTranslation: text("exampleTranslation"),
  };
}

/** What to tell the Learner when a Personal Word could not be written. */
function stateFor(error: unknown): PersonalWordFormState {
  if (error instanceof PersonalWordInputError) {
    const fields = error.fields.map((f) => FIELD_NAMES[f]).join(", ");
    return { error: `Hãy nhập ${fields}.` };
  }
  if (error instanceof WordExistsError) {
    const { id, term, partOfSpeech, meaning } = error.word;
    return {
      error: error.mine ? "Bạn đã thêm từ này rồi." : "Thư viện đã có từ này.",
      existing: { id, term, partOfSpeech, meaning, mine: error.mine },
    };
  }
  if (error instanceof WordListNotFoundError) {
    return { error: "Không tìm thấy danh sách này." };
  }
  if (error instanceof PersonalWordNotFoundError) {
    return { error: "Không tìm thấy từ này." };
  }
  throw error;
}

/** Writes a Personal Word into the Learner's list `listId`. */
export async function addPersonalWordAction(
  listId: string,
  _previous: PersonalWordFormState,
  formData: FormData,
): Promise<PersonalWordFormState> {
  checkId(listId);
  const { learner } = await requireLearner();
  const input = inputFrom(formData);
  try {
    await core.addPersonalWord(learner.id, listId, input);
  } catch (error) {
    return { ...stateFor(error), values: input };
  }
  refresh();
  return { error: null };
}

/** Changes the Learner's Personal Word `wordId`; its Card stays. */
export async function editPersonalWordAction(
  wordId: string,
  _previous: PersonalWordFormState,
  formData: FormData,
): Promise<PersonalWordFormState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  const input = inputFrom(formData);
  try {
    await core.editPersonalWord(learner.id, wordId, input);
  } catch (error) {
    return { ...stateFor(error), values: input };
  }
  refresh();
  return { error: null };
}

/** Deletes the Learner's Personal Word `wordId`, from every list, with its Card. */
export async function deletePersonalWordAction(wordId: string): Promise<PersonalWordFormState> {
  checkId(wordId);
  const { learner } = await requireLearner();
  try {
    await core.deletePersonalWord(learner.id, wordId);
  } catch (error) {
    return stateFor(error);
  }
  refresh();
  return { error: null };
}
