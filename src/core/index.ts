import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { curatedDecks } from "./curated-deck";
import { dailyReviews } from "./daily-review";
import { enrollments } from "./enrollment";
import { operators } from "./operator";
import { progresses } from "./progress";
import { topics } from "./topic";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export type Clock = { now(): Date };

export type CoreDeps = { db: Db; clock: Clock };

export type Learner = typeof schema.learner.$inferSelect;

export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";
export const DEFAULT_NEW_WORD_LIMIT = 10;

export function createCore({ db, clock }: CoreDeps) {
  return {
    ...curatedDecks({ db, clock }),
    ...enrollments({ db, clock }),
    ...dailyReviews({ db, clock }),
    ...progresses({ db, clock }),
    ...operators({ db, clock }),
    ...topics({ db, clock }),

    /** Returns the user's Learner, creating it with defaults on first sign-in. */
    async ensureLearner(userId: string): Promise<Learner> {
      await db
        .insert(schema.learner)
        .values({
          userId,
          timezone: DEFAULT_TIMEZONE,
          newWordLimit: DEFAULT_NEW_WORD_LIMIT,
          createdAt: clock.now(),
        })
        .onConflictDoNothing({ target: schema.learner.userId });

      const [learner] = await db
        .select()
        .from(schema.learner)
        .where(eq(schema.learner.userId, userId));
      return learner;
    },
  };
}

export type Core = ReturnType<typeof createCore>;

export { CuratedDeckValidationError } from "./curated-deck-file";
export { NotOperatorError } from "./operator";
export { BlankTopicNameError, DuplicateTopicError } from "./topic";
export type { Operator } from "./operator";
export { RATINGS } from "./daily-review";
export type {
  DailyReview,
  FsrsState,
  Rating,
  ReviewItem,
  ReviewLogEntry,
  ReviewWord,
} from "./daily-review";
export type { EnrollmentSummary } from "./enrollment";
export { LENGTHS, LEVELS, PassageNotDraftError } from "./passage";
export type {
  AcceptedTranslation,
  Length,
  PublishBlocker,
  PublishResult,
  Level,
  Passage,
  PassageDetails,
  PassageFilter,
  PassageState,
  PassageSummary,
  Side,
} from "./passage";
export type { Progress } from "./progress";
export type { Topic } from "./topic";
export type {
  CuratedDeck,
  CuratedDeckSummary,
  CuratedWord,
  ImportSummary,
} from "./curated-deck";
