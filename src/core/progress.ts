import { and, count, eq, gte, isNull, lt } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db, Learner } from ".";
import { dueCountToday, getLearner } from "./daily-review";
import { streakOf } from "./studied-day";
import { addDays, localDate, startOfLocalDate } from "./time";

/** How many days ahead the forecast of due Cards looks. */
const FORECAST_DAYS = 7;

/** How the Learner is getting on overall. */
export type Progress = {
  streak: number;
  /** Whether today is a Studied Day yet. */
  studiedToday: boolean;
  /** Cards still to review today, as Daily Review counts them. */
  dueToday: number;
  /** Words that became the Learner's Cards, in any Deck. */
  learnedWordCount: number;
  /** Cards that fall due on each of the next days, from tomorrow. */
  forecast: { day: string; dueCount: number }[];
};

/**
 * How many of the Learner's Cards fall due on each of the next
 * `FORECAST_DAYS` days, from Enrollments that are not paused.
 */
async function forecastOf(q: Db, learner: Learner, now: Date) {
  const today = localDate(now, learner.timezone);
  const days = Array.from({ length: FORECAST_DAYS }, (_, i) => addDays(today, i + 1));
  const from = startOfLocalDate(days[0], learner.timezone);
  const until = startOfLocalDate(addDays(today, FORECAST_DAYS + 1), learner.timezone);
  const cards = await q
    .select({ dueAt: schema.card.dueAt })
    .from(schema.card)
    .innerJoin(schema.word, eq(schema.word.id, schema.card.wordId))
    .innerJoin(
      schema.enrollment,
      and(
        eq(schema.enrollment.deckId, schema.word.deckId),
        eq(schema.enrollment.learnerId, learner.id),
        isNull(schema.enrollment.pausedAt),
      ),
    )
    .where(
      and(
        eq(schema.card.learnerId, learner.id),
        isNull(schema.word.retiredAt),
        gte(schema.card.dueAt, from),
        lt(schema.card.dueAt, until),
      ),
    );

  const dueCounts = new Map(days.map((day) => [day, 0]));
  for (const { dueAt } of cards) {
    const day = localDate(dueAt, learner.timezone);
    dueCounts.set(day, dueCounts.get(day)! + 1);
  }
  return days.map((day) => ({ day, dueCount: dueCounts.get(day)! }));
}

export function progresses({ db, clock }: CoreDeps) {
  return {
    /**
     * The Learner's Streak, whether they have studied today, how many Cards
     * are due today and in the coming days, and how many Words they have
     * learned. Retired Words count in none of these.
     */
    async progress(learnerId: string): Promise<Progress> {
      const now = clock.now();
      const learner = await getLearner(db, learnerId);

      const [streak, dueToday, forecast, [{ learnedWordCount }]] = await Promise.all([
        streakOf(db, learner, now),
        dueCountToday(db, learner, now),
        forecastOf(db, learner, now),
        db
          .select({ learnedWordCount: count() })
          .from(schema.card)
          .innerJoin(schema.word, eq(schema.word.id, schema.card.wordId))
          .where(
            and(eq(schema.card.learnerId, learnerId), isNull(schema.word.retiredAt)),
          ),
      ]);
      return { ...streak, dueToday, learnedWordCount, forecast };
    },
  };
}
