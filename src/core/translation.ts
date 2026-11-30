import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import { getLearner } from "./daily-review";
import type { Level } from "./passage";

export const DIRECTIONS = ["en-vi", "vi-en"] as const;

/** Which way a Learner translates: Anh → Việt or Việt → Anh. */
export type Direction = (typeof DIRECTIONS)[number];

/** The direction and level a Learner practises translating with. */
export type TranslationPreferences = { direction: Direction; level: Level };

const DEFAULT_PREFERENCES: TranslationPreferences = {
  direction: "en-vi",
  level: "A2",
};

export function translations({ db }: CoreDeps) {
  return {
    /**
     * The direction and level the Learner last chose, or Anh → Việt at A2
     * before they have chosen any.
     */
    async translationPreferences(
      learnerId: string,
    ): Promise<TranslationPreferences> {
      const learner = await getLearner(db, learnerId);
      return {
        direction: learner.translationDirection ?? DEFAULT_PREFERENCES.direction,
        level: learner.translationLevel ?? DEFAULT_PREFERENCES.level,
      };
    },

    /** Remembers the direction and level the Learner chose. */
    async setTranslationPreferences(
      learnerId: string,
      { direction, level }: TranslationPreferences,
    ): Promise<void> {
      await db
        .update(schema.learner)
        .set({ translationDirection: direction, translationLevel: level })
        .where(eq(schema.learner.id, learnerId));
    },
  };
}
