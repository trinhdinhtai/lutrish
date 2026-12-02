import { and, asc, count, eq, isNotNull, type SQL } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import { freeSlug, tidyTitle } from "./content-text";
import { LEVEL_SCALES } from "./course";
import {
  VOCABULARY_TOPICS,
  vocabularyTopic,
  type VocabularyTopic,
} from "./vocabulary-topic";
import {
  normalizeTerm,
  parseContentFiles,
  type ContentFile,
  type LibraryWordInput,
} from "./curated-deck-file";
import { libraryWordFields, sameLibraryWord } from "./library-word";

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
  /** The Deck's Vocabulary Topic, if it has one. */
  topic: VocabularyTopic | null;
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

/**
 * What an Operator writes for a Curated Deck: its level is a label on its
 * Course's scale, and it may have no Vocabulary Topic.
 */
export type CuratedDeckDetails = {
  title: string;
  description: string;
  level: string;
  /** The key of a Vocabulary Topic on VOCABULARY_TOPICS, or null for none. */
  topicKey: string | null;
};

/** Thrown when a Curated Deck's level is not on its Course's level scale. */
export class LevelNotOnScaleError extends Error {
  constructor(level: string, course: string) {
    super(`"${level}" is not a level of Course "${course}"`);
    this.name = "LevelNotOnScaleError";
  }
}

/**
 * Published Curated Decks of one Course with the same Vocabulary Topic, or
 * with none.
 */
export type CuratedDeckGroup = {
  topic: VocabularyTopic | null;
  decks: CuratedDeckSummary[];
};

/**
 * A Course's published Curated Decks in groups: by Topic when `byTopic`,
 * otherwise all in one group with no Topic.
 */
export type CuratedDeckGroups = {
  byTopic: boolean;
  groups: CuratedDeckGroup[];
};

/** Which published Curated Decks a Learner looks at: a Course's, and a level's. */
export type CuratedDeckFilter = { course?: string; level?: string };

type Files = ContentFile[];

/** The condition for published Curated Decks matching `filter`. */
function publishedDecks(filter: CuratedDeckFilter): SQL | undefined {
  return and(
    eq(schema.deck.state, "published"),
    filter.course === undefined
      ? undefined
      : eq(schema.course.slug, filter.course),
    filter.level === undefined ? undefined : eq(schema.deck.level, filter.level),
  );
}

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
      topicKey: schema.deck.topicKey,
      wordCount: count(schema.deckWord.wordId),
    })
    .from(schema.deck)
    .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
    .leftJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
    .where(and(eq(schema.deck.kind, "curated"), where))
    .groupBy(schema.deck.id, schema.course.id)
    .orderBy(asc(schema.deck.title));
  return rows.map((row) => ({
    slug: row.slug!,
    title: row.title,
    description: row.description,
    course: { slug: row.courseSlug, title: row.courseTitle },
    level: row.level,
    state: row.state,
    topic: (row.topicKey && vocabularyTopic(row.topicKey)) || null,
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
            let word: { id: string } | null = await sameLibraryWord(
              tx,
              term,
              content.partOfSpeech,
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
      listDecks(deps, publishedDecks(filter)),

    /**
     * The published Curated Decks of the Course `filter.course`, of every
     * level or of `filter.level`, easiest level first and then by title, in
     * groups. When any of the Course's published Decks has a vocabulary
     * Topic, whatever its level, there is a group for each Topic, in
     * VOCABULARY_TOPICS order, and one for the Decks with none last; groups
     * with no Deck are left out. Otherwise every Deck is in one group with
     * no Topic.
     */
    async curatedDeckGroups(
      filter: CuratedDeckFilter & { course: string },
    ): Promise<CuratedDeckGroups> {
      const [course] = await db
        .select({ levelScale: schema.course.levelScale })
        .from(schema.course)
        .where(eq(schema.course.slug, filter.course));
      if (!course) return { byTopic: false, groups: [] };
      const levels: readonly string[] = LEVEL_SCALES[course.levelScale];
      const [decks, [{ withTopic }]] = await Promise.all([
        listDecks(deps, publishedDecks(filter)),
        // Of every level: a level's Decks keep the Course's grouping.
        db
          .select({ withTopic: count() })
          .from(schema.deck)
          .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
          .where(
            and(
              eq(schema.deck.kind, "curated"),
              publishedDecks({ course: filter.course }),
              isNotNull(schema.deck.topicKey),
            ),
          ),
      ]);
      // Sorting is stable, so Decks of one level stay in title order.
      decks.sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level));

      if (withTopic === 0) {
        return {
          byTopic: false,
          groups: decks.length > 0 ? [{ topic: null, decks }] : [],
        };
      }
      const groups = new Map<string | null, CuratedDeckGroup>();
      for (const deck of decks) {
        const key = deck.topic?.key ?? null;
        const group = groups.get(key) ?? { topic: deck.topic, decks: [] };
        groups.set(key, group);
        group.decks.push(deck);
      }
      // In list order; the Decks with no Topic, not on it, come last.
      const place = ({ topic }: CuratedDeckGroup) =>
        topic
          ? VOCABULARY_TOPICS.findIndex((t) => t.key === topic.key)
          : VOCABULARY_TOPICS.length;
      return {
        byTopic: true,
        groups: [...groups.values()].sort((a, b) => place(a) - place(b)),
      };
    },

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
        .select(libraryWordFields)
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
 * `details` tidied and checked against the Course `course`, whose level
 * scale is `levelScale`: a blank title throws BlankTitleError, a level off
 * the scale LevelNotOnScaleError, and a Topic key not on VOCABULARY_TOPICS
 * an Error.
 */
function checkDetails(
  course: { slug: string; levelScale: keyof typeof LEVEL_SCALES },
  details: CuratedDeckDetails,
): CuratedDeckDetails {
  const title = tidyTitle(details.title);
  const levels: readonly string[] = LEVEL_SCALES[course.levelScale];
  if (!levels.includes(details.level)) {
    throw new LevelNotOnScaleError(details.level, course.slug);
  }
  if (details.topicKey !== null && !vocabularyTopic(details.topicKey)) {
    throw new Error(`No Vocabulary Topic "${details.topicKey}"`);
  }
  return {
    title,
    description: details.description.normalize("NFC").trim(),
    level: details.level,
    topicKey: details.topicKey,
  };
}

/**
 * Curated Deck actions only an Operator may take. Reached through asOperator.
 */
export function curatedDeckEditing(deps: CoreDeps) {
  const { db, clock } = deps;

  /** The Curated Deck `slug` moved to `state`, if it is now in one of `from`. */
  async function moveDeck(
    slug: string,
    from: DeckState[],
    state: DeckState,
  ): Promise<void> {
    const [deck] = await db
      .select({ id: schema.deck.id, state: schema.deck.state })
      .from(schema.deck)
      .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
    if (!deck) throw new Error(`No Curated Deck "${slug}"`);
    if (deck.state === state) return;
    if (!from.includes(deck.state)) {
      throw new Error(`Curated Deck "${slug}" is ${deck.state}, not ${from.join(" or ")}`);
    }
    await db
      .update(schema.deck)
      .set({ state, updatedAt: clock.now() })
      .where(eq(schema.deck.id, deck.id));
  }

  return {
    /**
     * Curated Decks whatever their state, with their number of Words, by
     * title: every one, or those of one Course.
     */
    listCuratedDecks: (filter: { course?: string } = {}) =>
      listDecks(
        deps,
        filter.course === undefined
          ? undefined
          : eq(schema.course.slug, filter.course),
      ),

    /** The Curated Deck `slug` whatever its state, or null when there is none. */
    async getCuratedDeckSummary(slug: string): Promise<CuratedDeckSummary | null> {
      const [deck] = await listDecks(deps, eq(schema.deck.slug, slug));
      return deck ?? null;
    },

    /**
     * Creates a draft Curated Deck with no Words in the Course `courseSlug`,
     * and returns its slug, made unaccented from the title and kept when the
     * title changes. Learners do not see it until it is published.
     */
    async createDraftDeck(
      courseSlug: string,
      details: CuratedDeckDetails,
    ): Promise<string> {
      const [course] = await db
        .select({
          id: schema.course.id,
          slug: schema.course.slug,
          levelScale: schema.course.levelScale,
        })
        .from(schema.course)
        .where(eq(schema.course.slug, courseSlug));
      if (!course) throw new Error(`No Course "${courseSlug}"`);
      const checked = checkDetails(course, details);
      const slug = await freeSlug(
        db,
        schema.deck,
        schema.deck.slug,
        checked.title,
        "bo-tu",
      );
      const now = clock.now();
      await db.insert(schema.deck).values({
        kind: "curated",
        slug,
        courseId: course.id,
        state: "draft",
        ...checked,
        createdAt: now,
        updatedAt: now,
      });
      return slug;
    },

    /**
     * Changes the title, description, level and Topic of the Curated Deck
     * `slug`, whatever its state.
     */
    async editCuratedDeck(
      slug: string,
      details: CuratedDeckDetails,
    ): Promise<void> {
      const [deck] = await db
        .select({
          id: schema.deck.id,
          courseSlug: schema.course.slug,
          levelScale: schema.course.levelScale,
        })
        .from(schema.deck)
        .innerJoin(schema.course, eq(schema.course.id, schema.deck.courseId))
        .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
      if (!deck) throw new Error(`No Curated Deck "${slug}"`);
      const checked = checkDetails(
        { slug: deck.courseSlug, levelScale: deck.levelScale },
        details,
      );
      await db
        .update(schema.deck)
        .set({ ...checked, updatedAt: clock.now() })
        .where(eq(schema.deck.id, deck.id));
    },

    /** Publishes the draft or hidden Curated Deck `slug` for Learners. */
    publishCuratedDeck: (slug: string) =>
      moveDeck(slug, ["draft", "hidden"], "published"),

    /** Hides the published Curated Deck `slug` from its Course. */
    hideCuratedDeck: (slug: string) => moveDeck(slug, ["published"], "hidden"),

    /**
     * Deletes the draft Curated Deck `slug`. Its Words stay in the Word
     * Library. A Deck that was ever published is hidden instead, so this
     * throws for one that is not a draft; one that is gone already is left
     * as it is.
     */
    async deleteDraftDeck(slug: string): Promise<void> {
      const deleted = await db
        .delete(schema.deck)
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, slug),
            eq(schema.deck.state, "draft"),
          ),
        )
        .returning({ id: schema.deck.id });
      if (deleted.length > 0) return;
      const [deck] = await db
        .select({ state: schema.deck.state })
        .from(schema.deck)
        .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
      // A Deck already gone is fine: the Operator may confirm twice.
      if (deck) {
        throw new Error(`Curated Deck "${slug}" is ${deck.state}, not draft`);
      }
    },
  };
}
