import {
  and,
  asc,
  count,
  eq,
  exists,
  isNotNull,
  isNull,
  not,
  or,
} from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";

/** A Learner's Enrollment in a Deck, with how far they have got through it. */
export type EnrollmentSummary = {
  deckSlug: string;
  paused: boolean;
  /** Words of the Deck that are the Learner's Cards. */
  introducedWordCount: number;
  wordCount: number;
};

/**
 * Whether the Learner's Card for a Word is in play: it is, unless every
 * Deck they are enrolled in that lists the Word is paused. A Card whose
 * Word no enrolled Deck lists any more, since an Operator took it out,
 * stays in play: taking a Word out of a Deck affects no Card (ADR 0003).
 */
export function cardInActiveEnrollment(q: Db, learnerId: string) {
  const enrolledDeckListsWord = (paused: boolean) =>
    exists(
      q
        .select()
        .from(schema.deckWord)
        .innerJoin(
          schema.enrollment,
          eq(schema.enrollment.deckId, schema.deckWord.deckId),
        )
        .where(
          and(
            eq(schema.deckWord.wordId, schema.card.wordId),
            eq(schema.enrollment.learnerId, learnerId),
            paused
              ? isNotNull(schema.enrollment.pausedAt)
              : isNull(schema.enrollment.pausedAt),
          ),
        ),
    );
  return or(enrolledDeckListsWord(false), not(enrolledDeckListsWord(true)))!;
}

export function enrollments({ db, clock }: CoreDeps) {
  /** Sets when the Learner's Enrollment in a Curated Deck was paused. */
  async function setPausedAt(learnerId: string, deckSlug: string, pausedAt: Date | null) {
    const [updated] = await db
      .update(schema.enrollment)
      .set({ pausedAt })
      .from(schema.deck)
      .where(
        and(
          eq(schema.enrollment.learnerId, learnerId),
          eq(schema.enrollment.deckId, schema.deck.id),
          eq(schema.deck.kind, "curated"),
          eq(schema.deck.slug, deckSlug),
        ),
      )
      .returning({ id: schema.enrollment.id });
    if (!updated) throw new Error(`Not enrolled in Deck "${deckSlug}"`);
  }

  return {
    /**
     * Enrolls the Learner in a published Curated Deck; enrolling again
     * changes nothing.
     */
    async enroll(learnerId: string, deckSlug: string): Promise<void> {
      const [deck] = await db
        .select({ id: schema.deck.id })
        .from(schema.deck)
        .where(
          and(
            eq(schema.deck.kind, "curated"),
            eq(schema.deck.slug, deckSlug),
            eq(schema.deck.state, "published"),
          ),
        );
      if (!deck) throw new Error(`No Curated Deck "${deckSlug}"`);

      await db
        .insert(schema.enrollment)
        .values({ learnerId, deckId: deck.id, createdAt: clock.now() })
        .onConflictDoNothing({
          target: [schema.enrollment.learnerId, schema.enrollment.deckId],
        });
    },

    /**
     * Pauses the Learner's Enrollment: its Deck's Cards leave Daily Review
     * and give no new Words, keeping their FSRS state and history.
     */
    async pauseEnrollment(learnerId: string, deckSlug: string): Promise<void> {
      await setPausedAt(learnerId, deckSlug, clock.now());
    },

    /** Resumes a paused Enrollment: its Deck's Cards return as they were. */
    async resumeEnrollment(learnerId: string, deckSlug: string): Promise<void> {
      await setPausedAt(learnerId, deckSlug, null);
    },

    /** Slugs of the Decks the Learner is enrolled in, oldest Enrollment first. */
    async enrolledDeckSlugs(learnerId: string): Promise<string[]> {
      const rows = await db
        .select({ slug: schema.deck.slug })
        .from(schema.enrollment)
        .innerJoin(schema.deck, eq(schema.deck.id, schema.enrollment.deckId))
        .where(eq(schema.enrollment.learnerId, learnerId))
        .orderBy(asc(schema.enrollment.seq));
      return rows.map((r) => r.slug!);
    },

    /**
     * The Learner's Enrollments, oldest first, with how many of each Deck's
     * Words are their Cards, learned through this Deck or another one.
     */
    async enrollmentsOf(learnerId: string): Promise<EnrollmentSummary[]> {
      const rows = await db
        .select({
          deckSlug: schema.deck.slug,
          pausedAt: schema.enrollment.pausedAt,
          introducedWordCount: count(schema.card.id),
          wordCount: count(schema.deckWord.wordId),
        })
        .from(schema.enrollment)
        .innerJoin(schema.deck, eq(schema.deck.id, schema.enrollment.deckId))
        .leftJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
        .leftJoin(
          schema.card,
          and(
            eq(schema.card.wordId, schema.deckWord.wordId),
            eq(schema.card.learnerId, learnerId),
          ),
        )
        .where(eq(schema.enrollment.learnerId, learnerId))
        .groupBy(schema.enrollment.id, schema.deck.slug)
        .orderBy(asc(schema.enrollment.seq));
      return rows.map(({ deckSlug, pausedAt, ...counts }) => ({
        deckSlug: deckSlug!,
        paused: pausedAt !== null,
        ...counts,
      }));
    },
  };
}
