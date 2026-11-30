import { and, asc, eq, gte, isNull, lt, notExists } from "drizzle-orm";
import { DefaultScheduler, Rating as FsrsRating } from "ts-fsrs";
import * as schema from "@/db/schema";
import type { CoreDeps, Db, Learner } from ".";
import { startOfDay, startOfNextDay } from "./time";

/** A Learner's self-assessment after flipping a Card (Quên / Khó / Được / Dễ). */
export type Rating = "again" | "hard" | "good" | "easy";

const fsrsGrades = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
} as const;

export type ReviewWord = {
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipa: string;
  example: string;
  exampleTranslation: string;
};

/** What Daily Review shows next: a Card, or a new Word not yet a Card. */
export type ReviewItem = { wordId: string; isNew: boolean; word: ReviewWord };

export type DailyReview = {
  /** Cards still to review today. */
  dueCount: number;
  /** New Words still to introduce today. */
  newCount: number;
  next: ReviewItem | null;
};

/** The FSRS state of a Card, as recorded in its review log. */
export type FsrsState = {
  scheduleStatus: "new" | "learning" | "review";
  /** 0 New, 1 Learning, 2 Review, 3 Relearning. */
  state: 0 | 1 | 2 | 3;
  dueAt: Date;
  lastReviewAt: Date | null;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
};

export type ReviewLogEntry = {
  rating: Rating;
  reviewedAt: Date;
  before: FsrsState;
  after: FsrsState;
};

const wordFields = {
  term: schema.word.term,
  partOfSpeech: schema.word.partOfSpeech,
  meaning: schema.word.meaning,
  ipa: schema.word.ipa,
  example: schema.word.example,
  exampleTranslation: schema.word.exampleTranslation,
};

let scheduler: Promise<DefaultScheduler<"FSRS-7">> | undefined;
function getScheduler() {
  scheduler ??= DefaultScheduler({ version: "FSRS-7", enableFuzz: false });
  return scheduler;
}

function fsrsState(card: FsrsState): FsrsState {
  return {
    scheduleStatus: card.scheduleStatus,
    state: card.state,
    dueAt: card.dueAt,
    lastReviewAt: card.lastReviewAt,
    stability: card.stability,
    stabilityFast: card.stabilityFast,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep,
  };
}

/** Review logs keep FSRS state as JSON, where dates become strings. */
function reviveState(json: unknown): FsrsState {
  const state = json as FsrsState & { dueAt: string; lastReviewAt: string | null };
  return {
    ...state,
    dueAt: new Date(state.dueAt),
    lastReviewAt: state.lastReviewAt ? new Date(state.lastReviewAt) : null,
  };
}

async function getLearner(db: Db, learnerId: string) {
  const [learner] = await db
    .select()
    .from(schema.learner)
    .where(eq(schema.learner.id, learnerId));
  if (!learner) throw new Error(`No Learner "${learnerId}"`);
  return learner;
}

/** A row with a Word's fields as the item Daily Review shows. */
function reviewItem(row: { wordId: string } & ReviewWord, isNew: boolean): ReviewItem {
  return {
    wordId: row.wordId,
    isNew,
    word: {
      term: row.term,
      partOfSpeech: row.partOfSpeech,
      meaning: row.meaning,
      ipa: row.ipa,
      example: row.example,
      exampleTranslation: row.exampleTranslation,
    },
  };
}

export function dailyReviews({ db, clock }: CoreDeps) {
  /** The new Words the Learner can still be introduced to today, in order. */
  async function newWordsToday(learner: Learner, now: Date) {
    const introduced = await db.$count(
      schema.card,
      and(
        eq(schema.card.learnerId, learner.id),
        gte(schema.card.createdAt, startOfDay(now, learner.timezone)),
      ),
    );
    const remaining = Math.max(learner.newWordLimit - introduced, 0);
    if (remaining === 0) return [];

    return db
      .select({ wordId: schema.word.id, ...wordFields })
      .from(schema.enrollment)
      .innerJoin(schema.word, eq(schema.word.deckId, schema.enrollment.deckId))
      .where(
        and(
          eq(schema.enrollment.learnerId, learner.id),
          isNull(schema.word.retiredAt),
          notExists(
            db
              .select()
              .from(schema.card)
              .where(
                and(
                  eq(schema.card.learnerId, learner.id),
                  eq(schema.card.wordId, schema.word.id),
                ),
              ),
          ),
        ),
      )
      .orderBy(asc(schema.word.position))
      .limit(remaining);
  }

  /**
   * The Learner's Cards due today, soonest first: Cards in review are due
   * for the whole day, Cards in learning or relearning steps once their step
   * is up (`dueNow`) and ahead of time otherwise (`later`).
   */
  async function dueCardsToday(learner: Learner, now: Date) {
    const cards = await db
      .select({
        wordId: schema.word.id,
        ...wordFields,
        scheduleStatus: schema.card.scheduleStatus,
        dueAt: schema.card.dueAt,
      })
      .from(schema.card)
      .innerJoin(schema.word, eq(schema.word.id, schema.card.wordId))
      .innerJoin(
        schema.enrollment,
        and(
          eq(schema.enrollment.deckId, schema.word.deckId),
          eq(schema.enrollment.learnerId, learner.id),
        ),
      )
      .where(
        and(
          eq(schema.card.learnerId, learner.id),
          isNull(schema.word.retiredAt),
          lt(schema.card.dueAt, startOfNextDay(now, learner.timezone)),
        ),
      )
      .orderBy(asc(schema.card.dueAt), asc(schema.card.seq));

    const isDueNow = (c: (typeof cards)[number]) =>
      c.scheduleStatus === "review" || c.dueAt <= now;
    return {
      dueNow: cards.filter(isDueNow),
      later: cards.filter((c) => !isDueNow(c)),
    };
  }

  return {
    /**
     * Today's Daily Review for the Learner and what to show next: Cards due
     * now, then new Words, then Cards whose learning step is not up yet.
     */
    async dailyReview(learnerId: string): Promise<DailyReview> {
      const now = clock.now();
      const learner = await getLearner(db, learnerId);
      const [{ dueNow, later }, newWords] = await Promise.all([
        dueCardsToday(learner, now),
        newWordsToday(learner, now),
      ]);

      const [nextDue] = dueNow;
      const [nextNew] = newWords;
      const [nextLater] = later;
      return {
        dueCount: dueNow.length + later.length,
        newCount: newWords.length,
        next: nextDue
          ? reviewItem(nextDue, false)
          : nextNew
            ? reviewItem(nextNew, true)
            : nextLater
              ? reviewItem(nextLater, false)
              : null,
      };
    },

    /**
     * Records the Learner's Rating of a Word's Card and schedules its next
     * review. A new Word becomes a Card on its first Rating.
     */
    async rate(learnerId: string, wordId: string, rating: Rating): Promise<void> {
      const now = clock.now();
      const fsrs = await getScheduler();

      let [card] = await db
        .select()
        .from(schema.card)
        .where(
          and(eq(schema.card.learnerId, learnerId), eq(schema.card.wordId, wordId)),
        );
      if (!card) {
        const learner = await getLearner(db, learnerId);
        const newWords = await newWordsToday(learner, now);
        if (!newWords.some((w) => w.wordId === wordId)) {
          throw new Error(`Word "${wordId}" is not due for this Learner`);
        }
        [card] = await db
          .insert(schema.card)
          .values({
            learnerId,
            wordId,
            ...fsrsState(fsrs.newCard({ now })),
            createdAt: now,
          })
          .onConflictDoNothing()
          .returning();
        // A concurrent first rating already created it.
        if (!card) return;
      }

      const before = fsrsState(card);
      const after = fsrsState(
        fsrs.review({
          card: { ...before, cardId: card.id },
          grade: fsrsGrades[rating],
          now,
        }).card,
      );

      await db.transaction(async (tx) => {
        await tx.update(schema.card).set(after).where(eq(schema.card.id, card.id));
        await tx.insert(schema.reviewLog).values({
          cardId: card.id,
          rating,
          reviewedAt: now,
          before,
          after,
        });
      });
    },

    /** Every Rating of the Learner's Card for a Word, oldest first. */
    async reviewHistory(learnerId: string, wordId: string): Promise<ReviewLogEntry[]> {
      const rows = await db
        .select({
          rating: schema.reviewLog.rating,
          reviewedAt: schema.reviewLog.reviewedAt,
          before: schema.reviewLog.before,
          after: schema.reviewLog.after,
        })
        .from(schema.reviewLog)
        .innerJoin(schema.card, eq(schema.card.id, schema.reviewLog.cardId))
        .where(
          and(eq(schema.card.learnerId, learnerId), eq(schema.card.wordId, wordId)),
        )
        .orderBy(asc(schema.reviewLog.seq));
      return rows.map((row) => ({
        ...row,
        before: reviveState(row.before),
        after: reviveState(row.after),
      }));
    },
  };
}
