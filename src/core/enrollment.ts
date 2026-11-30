import { and, asc, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";

export function enrollments({ db, clock }: CoreDeps) {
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

    /** Slugs of the Decks the Learner is enrolled in, oldest Enrollment first. */
    async enrolledDeckSlugs(learnerId: string): Promise<string[]> {
      const rows = await db
        .select({ slug: schema.deck.slug })
        .from(schema.enrollment)
        .innerJoin(schema.deck, eq(schema.deck.id, schema.enrollment.deckId))
        .where(eq(schema.enrollment.learnerId, learnerId))
        .orderBy(asc(schema.enrollment.createdAt), asc(schema.enrollment.id));
      return rows.map((r) => r.slug!);
    },
  };
}
