import { and, asc, count, eq, sql, type SQL } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import type { Topic } from "./topic";
import {
  normalizeTerm,
  parseContentFiles,
  type ContentFile,
  type LibraryWordInput,
} from "./curated-deck-file";

export type LibraryWord = LibraryWordInput & { id: string };

/** Draft, published or hidden: Learners only see published Decks. */
export type DeckState = (typeof schema.deck.state.enumValues)[number];

export type CuratedDeckSummary = {
  slug: string;
  title: string;
  description: string;
  course: { slug: string; title: string };
  /** A label on the level scale of the Deck's Course. */
  level: string;
  state: DeckState;
  topic: Topic | null;
  wordCount: number;
};

/**
 * What an import did: the Courses and Decks it created and the slugs it
 * skipped because they already exist, and the Library Words it created or
 * reused.
 */
export type ImportSummary = {
  courses: { created: number; skipped: string[] };
  decks: { created: number; skipped: string[] };
  words: { created: number; reused: number };
};

export type CuratedDeck = Omit<
  CuratedDeckSummary,
  "wordCount" | "topic" | "state"
> & {
  words: LibraryWord[];
};

/** Which published Curated Decks a Learner looks at: a Course's, and a level's. */
export type CuratedDeckFilter = { course?: string; level?: string };

type Files = ContentFile[];

/** Curated Decks matching `where`, with their number of Words, by title. */
async function listDecks(
  { db }: CoreDeps,
  where?: SQL,
): Promise<CuratedDeckSummary[]> {
  const rows = await db
    .select({
      slug: schema.deck.slug,
      title: schema.deck.title,
      description: schema.deck.description,
      courseSlug: schema.course.slug,
      courseTitle: schema.course.title,
      level: schema.deck.level,
      state: schema.deck.state,
      topicId: schema.topic.id,
      topicName: schema.topic.name,
      wordCount: count(schema.deckWord.wordId),
    })
    .from(schema.deck)
    .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
    .leftJoin(schema.topic, eq(schema.topic.id, schema.deck.topicId))
    .leftJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
    .where(and(eq(schema.deck.kind, "curated"), where))
    .groupBy(schema.deck.id, schema.course.id, schema.topic.id)
    .orderBy(asc(schema.deck.title));
  return rows.map((row) => ({
    slug: row.slug!,
    title: row.title,
    description: row.description,
    course: { slug: row.courseSlug, title: row.courseTitle },
    level: row.level,
    state: row.state,
    topic: row.topicId ? { id: row.topicId, name: row.topicName! } : null,
    wordCount: row.wordCount,
  }));
}

export function curatedDecks(deps: CoreDeps) {
  const { db, clock } = deps;
  return {
    /**
     * Creates the Courses and Curated Decks of course and deck files that do
     * not exist yet; one whose slug exists is skipped, since content is
     * edited in the app (ADR 0002). Imported Decks are published. Each Word
     * is the Library Word with the same term and part of speech if there is
     * one, as it is in the library; otherwise it is new.
     */
    async importContent(files: {
      courses: Files;
      decks: Files;
    }): Promise<ImportSummary> {
      const now = clock.now();
      const summary: ImportSummary = {
        courses: { created: 0, skipped: [] },
        decks: { created: 0, skipped: [] },
        words: { created: 0, reused: 0 },
      };

      await db.transaction(async (tx) => {
        const existing = await tx
          .select({
            id: schema.course.id,
            slug: schema.course.slug,
            levelScale: schema.course.levelScale,
          })
          .from(schema.course);
        const { courses, decks } = parseContentFiles(
          files,
          new Map(existing.map((c) => [c.slug, c.levelScale])),
        );
        const courseIds = new Map(existing.map((c) => [c.slug, c.id]));

        for (const input of courses) {
          if (courseIds.has(input.slug)) {
            summary.courses.skipped.push(input.slug);
            continue;
          }
          const [course] = await tx
            .insert(schema.course)
            .values({ ...input, createdAt: now })
            .returning({ id: schema.course.id });
          courseIds.set(input.slug, course.id);
          summary.courses.created++;
        }

        for (const input of decks) {
          const [deck] = await tx
            .insert(schema.deck)
            .values({
              kind: "curated",
              slug: input.slug,
              courseId: courseIds.get(input.course)!,
              level: input.level,
              state: "published",
              title: input.title,
              description: input.description,
              createdAt: now,
              updatedAt: now,
            })
            .onConflictDoNothing({ target: schema.deck.slug })
            .returning({ id: schema.deck.id });
          if (!deck) {
            summary.decks.skipped.push(input.slug);
            continue;
          }
          summary.decks.created++;

          for (const [position, content] of input.words.entries()) {
            const term = normalizeTerm(content.term);
            let [word] = await tx
              .select({ id: schema.word.id })
              .from(schema.word)
              .where(
                and(
                  eq(sql`lower(${schema.word.term})`, term.toLowerCase()),
                  eq(schema.word.partOfSpeech, content.partOfSpeech),
                ),
              );
            if (word) {
              summary.words.reused++;
            } else {
              [word] = await tx
                .insert(schema.word)
                .values({ ...content, term, createdAt: now, updatedAt: now })
                .returning({ id: schema.word.id });
              summary.words.created++;
            }
            await tx
              .insert(schema.deckWord)
              .values({ deckId: deck.id, wordId: word.id, position });
          }
        }
      });

      return summary;
    },

    /**
     * Published Curated Decks with their number of Words, by title: every
     * one, or those of one Course, and of one level on its scale.
     */
    listCuratedDecks: (filter: CuratedDeckFilter = {}) =>
      listDecks(
        deps,
        and(
          eq(schema.deck.state, "published"),
          filter.course === undefined
            ? undefined
            : eq(schema.course.slug, filter.course),
          filter.level === undefined
            ? undefined
            : eq(schema.deck.level, filter.level),
        ),
      ),

    /**
     * The ids of the Words of the published Curated Deck `slug` that the
     * Learner has Cards for, learned through this Deck or another one.
     */
    async learnedWordIds(learnerId: string, slug: string): Promise<string[]> {
      const rows = await db
        .select({ wordId: schema.card.wordId })
        .from(schema.deck)
        .innerJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
        .innerJoin(
          schema.card,
          and(
            eq(schema.card.wordId, schema.deckWord.wordId),
            eq(schema.card.learnerId, learnerId),
          ),
        )
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, slug),
            eq(schema.deck.state, "published"),
          ),
        )
        .orderBy(asc(schema.deckWord.position));
      return rows.map((r) => r.wordId);
    },

    /** A published Curated Deck with its Words, in Deck order. */
    async getCuratedDeck(slug: string): Promise<CuratedDeck | null> {
      const [deck] = await db
        .select({
          id: schema.deck.id,
          title: schema.deck.title,
          description: schema.deck.description,
          level: schema.deck.level,
          courseSlug: schema.course.slug,
          courseTitle: schema.course.title,
        })
        .from(schema.deck)
        .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, slug),
            eq(schema.deck.state, "published"),
          ),
        );
      if (!deck) return null;

      const words = await db
        .select({
          id: schema.word.id,
          term: schema.word.term,
          partOfSpeech: schema.word.partOfSpeech,
          meaning: schema.word.meaning,
          ipaUk: schema.word.ipaUk,
          ipaUs: schema.word.ipaUs,
          example: schema.word.example,
          exampleTranslation: schema.word.exampleTranslation,
        })
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .where(eq(schema.deckWord.deckId, deck.id))
        .orderBy(asc(schema.deckWord.position));

      return {
        slug,
        title: deck.title,
        description: deck.description,
        course: { slug: deck.courseSlug, title: deck.courseTitle },
        level: deck.level,
        words,
      };
    },
  };
}

/**
 * Curated Deck actions only an Operator may take. Reached through asOperator.
 */
export function curatedDeckEditing(deps: CoreDeps) {
  const { db, clock } = deps;
  return {
    /** Every Curated Deck, whatever its state, with its number of Words, by title. */
    listCuratedDecks: () => listDecks(deps),

    /** Gives the Curated Deck `slug` the Topic `topicId`, replacing any other. */
    async setCuratedDeckTopic(slug: string, topicId: string): Promise<void> {
      const [topic] = await db
        .select({ id: schema.topic.id })
        .from(schema.topic)
        .where(eq(schema.topic.id, topicId));
      if (!topic) throw new Error(`No Topic "${topicId}"`);

      const updated = await db
        .update(schema.deck)
        .set({ topicId, updatedAt: clock.now() })
        .where(
          and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)),
        )
        .returning({ id: schema.deck.id });
      if (updated.length === 0) throw new Error(`No Curated Deck "${slug}"`);
    },
  };
}
