import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import type { CoreDeps } from ".";
import { streakOf } from "./studied-day";

/** How the Learner is getting on overall. */
export type Progress = {
  streak: number;
  /** Whether today is a Studied Day yet. */
  studiedToday: boolean;
};

export function progresses({ db, clock }: CoreDeps) {
  return {
    /** The Learner's Streak and whether they have studied today. */
    async progress(learnerId: string): Promise<Progress> {
      const now = clock.now();
      const [learner] = await db
        .select()
        .from(schema.learner)
        .where(eq(schema.learner.id, learnerId));
      if (!learner) throw new Error(`No Learner "${learnerId}"`);
      return streakOf(db, learner, now);
    },
  };
}
