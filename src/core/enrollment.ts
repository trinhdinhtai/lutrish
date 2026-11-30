import { and, asc, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";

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
    /** Enrolls the Learner in a Curated Deck; enrolling again changes nothing. */
    async enroll(learnerId: string, deckSlug: string): Promise<void> {
      const [deck] = await db
        .select({ id: schema.deck.id })
        .from(schema.deck)
        .where(
          and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, deckSlug)),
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
  };
}
