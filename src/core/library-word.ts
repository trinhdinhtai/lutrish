import { and, asc, eq, ne, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import type { DeckState, LibraryWord } from "./curated-deck";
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
 * A Library Word as an Operator edits it: with every Curated Deck that has
 * it, whatever their state, which an edit changes too, and whether any
 * Learner has a Card for it, which keeps it from being deleted.
 */
export type LibraryWordDetails = {
  word: LibraryWord;
  decks: {
    slug: string;
    title: string;
    course: { slug: string; title: string };
    state: DeckState;
  }[];
  hasCards: boolean;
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

/** Thrown when a Library Word some Learner has a Card for would be deleted. */
export class LibraryWordHasCardsError extends Error {
  constructor() {
    super("Learners have Cards for this Library Word, so it stays");
    this.name = "LibraryWordHasCardsError";
  }
}

/** Whether `error` is Postgres refusing a row a unique index has already. */
function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : undefined;
  return (cause as { code?: string } | undefined)?.code === "23505";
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
export function libraryWordEditing({ db, clock }: CoreDeps) {
  return {
    /**
     * The Library Word with the term `term`, whatever its case and extra
     * spaces, and the part of speech `partOfSpeech`, or null when there is
     * none: offered instead of writing the same Word again.
     */
    findLibraryWord: (term: string, partOfSpeech: string) =>
      sameLibraryWord(db, term, partOfSpeech),

    /**
     * The Library Word `id` with the Curated Decks that have it, by title,
     * or null when there is none.
     */
    async getLibraryWord(id: string): Promise<LibraryWordDetails | null> {
      const [word] = await db
        .select(libraryWordFields)
        .from(schema.word)
        .where(eq(schema.word.id, id));
      if (!word) return null;
      const [decks, hasCards] = await Promise.all([
        db
          .select({
            slug: schema.deck.slug,
            title: schema.deck.title,
            courseSlug: schema.course.slug,
            courseTitle: schema.course.title,
            state: schema.deck.state,
          })
          .from(schema.deckWord)
          .innerJoin(schema.deck, eq(schema.deck.id, schema.deckWord.deckId))
          .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
          .where(eq(schema.deckWord.wordId, id))
          .orderBy(asc(schema.deck.title)),
        db.$count(schema.card, eq(schema.card.wordId, id)),
      ]);
      return {
        word,
        decks: decks.map((d) => ({
          slug: d.slug!,
          title: d.title,
          course: { slug: d.courseSlug, title: d.courseTitle },
          state: d.state,
        })),
        hasCards: hasCards > 0,
      };
    },

    /**
     * Changes the Library Word `id`, tidied, in every Deck that has it.
     * Throws LibraryWordInputError for blank fields or an unknown part of
     * speech, and LibraryWordExistsError when another Library Word has the
     * new term and part of speech.
     */
    async editLibraryWord(id: string, input: LibraryWordInput): Promise<void> {
      const word = tidyWord(input);
      const same = () => sameLibraryWord(db, word.term, word.partOfSpeech, id);
      const clash = await same();
      if (clash) throw new LibraryWordExistsError(clash);
      const updated = await db
        .update(schema.word)
        .set({ ...word, updatedAt: clock.now() })
        .where(eq(schema.word.id, id))
        .returning({ id: schema.word.id })
        .catch(async (error: unknown) => {
          // Another Word got the same term and part of speech just now.
          if (!isUniqueViolation(error)) throw error;
          throw new LibraryWordExistsError((await same())!);
        });
      if (updated.length === 0) throw new Error(`No Library Word "${id}"`);
    },

    /**
     * Deletes the Library Word `id` and takes it out of every Deck that has
     * it. Throws LibraryWordHasCardsError when any Learner has a Card for it,
     * so no one's history is lost. One that is gone already is left as it is.
     */
    deleteLibraryWord: (id: string) =>
      db.transaction(async (tx) => {
        // Locks the Word so no Card for it is made while it is deleted.
        const [word] = await tx
          .select({ id: schema.word.id })
          .from(schema.word)
          .where(eq(schema.word.id, id))
          .for("update");
        if (!word) return;
        if ((await tx.$count(schema.card, eq(schema.card.wordId, id))) > 0) {
          throw new LibraryWordHasCardsError();
        }
        await tx.delete(schema.deckWord).where(eq(schema.deckWord.wordId, id));
        await tx.delete(schema.word).where(eq(schema.word.id, id));
      }),
  };
}
