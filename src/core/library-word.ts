import { and, eq, ne, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import type { LibraryWord } from "./curated-deck";
import {
  normalizeTerm,
  PARTS_OF_SPEECH,
  type LibraryWordInput,
} from "./curated-deck-file";

/** The columns of a Library Word, as LibraryWord has them. */
export const libraryWordFields = {
  id: schema.word.id,
  term: schema.word.term,
  partOfSpeech: schema.word.partOfSpeech,
  meaning: schema.word.meaning,
  ipaUk: schema.word.ipaUk,
  ipaUs: schema.word.ipaUs,
  example: schema.word.example,
  exampleTranslation: schema.word.exampleTranslation,
};

/**
 * Thrown when a Library Word would be written with the term and part of
 * speech of `word`, which the Word Library has already.
 */
export class LibraryWordExistsError extends Error {
  constructor(readonly word: LibraryWord) {
    super(`The Word Library has "${word.term}" (${word.partOfSpeech}) already`);
    this.name = "LibraryWordExistsError";
  }
}

/**
 * Thrown when a Library Word has blank `fields`, or a part of speech that
 * is not one of PARTS_OF_SPEECH.
 */
export class LibraryWordInputError extends Error {
  constructor(readonly fields: (keyof LibraryWordInput)[]) {
    super(`A Library Word needs a valid ${fields.join(", ")}`);
    this.name = "LibraryWordInputError";
  }
}

const WORD_FIELDS = [
  "term",
  "partOfSpeech",
  "meaning",
  "ipaUk",
  "ipaUs",
  "example",
  "exampleTranslation",
] as const satisfies (keyof LibraryWordInput)[];

/**
 * `input` with each field tidied as by tidyLine. Throws LibraryWordInputError
 * naming every field left blank, and the part of speech when it is not one
 * of PARTS_OF_SPEECH.
 */
export function tidyWord(input: LibraryWordInput): LibraryWordInput {
  const word = Object.fromEntries(
    WORD_FIELDS.map((field) => [field, tidyLine(input[field])]),
  ) as LibraryWordInput;
  const bad = WORD_FIELDS.filter((field) =>
    field === "partOfSpeech"
      ? !PARTS_OF_SPEECH.includes(word.partOfSpeech)
      : word[field] === "",
  );
  if (bad.length > 0) throw new LibraryWordInputError(bad);
  return word;
}

/**
 * The Library Word with the term `term`, whatever its case and extra spaces,
 * and the part of speech `partOfSpeech`, other than `exceptId`, or null when
 * there is none.
 */
export async function sameLibraryWord(
  q: Db,
  term: string,
  partOfSpeech: string,
  exceptId?: string,
): Promise<LibraryWord | null> {
  const [word] = await q
    .select(libraryWordFields)
    .from(schema.word)
    .where(
      and(
        eq(sql`lower(${schema.word.term})`, normalizeTerm(term).toLowerCase()),
        eq(schema.word.partOfSpeech, partOfSpeech),
        exceptId === undefined ? undefined : ne(schema.word.id, exceptId),
      ),
    );
  return word ?? null;
}

/** Library Word actions only an Operator may take. Reached through asOperator. */
export function libraryWordEditing({ db }: CoreDeps) {
  return {
    /**
     * The Library Word with the term `term`, whatever its case and extra
     * spaces, and the part of speech `partOfSpeech`, or null when there is
     * none: offered instead of writing the same Word again.
     */
    findLibraryWord: (term: string, partOfSpeech: string) =>
      sameLibraryWord(db, term, partOfSpeech),
  };
}
