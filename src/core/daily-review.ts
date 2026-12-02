import { and, asc, eq, gte, isNull, lt, max, notExists } from "drizzle-orm";
import { DefaultScheduler, Rating as FsrsRating } from "ts-fsrs";
import * as schema from "@/db/schema";
import type { CoreDeps, Db, Learner } from ".";
import { cardInActiveEnrollment } from "./enrollment";
import { recordStudiedDay } from "./studied-day";
import { startOfDay, startOfNextDay } from "./time";

/** A Learner's self-assessments after flipping a Card: Quên / Khó / Được / Dễ. */
export const RATINGS = ["again", "hard", "good", "easy"] as const;
export type Rating = (typeof RATINGS)[number];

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
  ipaUk: string;
  ipaUs: string;
  example: string;
  exampleTranslation: string;
};

/**
 * What Daily Review shows next: a Card, or a new Word not yet a Card, with
 * how long each Rating would put off its next review, in milliseconds.
 */
export type ReviewItem = {
  wordId: string;
  isNew: boolean;
  word: ReviewWord;
  intervals: Record<Rating, number>;
};

export type DailyReview = {
  /** Cards still to review today. */
  dueCount: number;
  /** New Words still to introduce today. */
  newCount: number;
  next: ReviewItem | null;
  /** Whether the Learner's latest Rating can still be undone. */
  canUndo: boolean;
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
  ipaUk: schema.word.ipaUk,
  ipaUs: schema.word.ipaUs,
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

/**
 * Makes the Word `wordId` the Learner's Card through a Learn Session, with
 * `rating` as its first review, and returns that review's log id; or null,
 * changing nothing, when the Learner has a Card for the Word already.
 */
export async function learnWord(
  q: Db,
  { learnerId, wordId, rating, origin, now }: {
    learnerId: string;
    wordId: string;
    rating: Rating;
    origin: (typeof schema.card.origin.enumValues)[number];
    now: Date;
  },
): Promise<string | null> {
  const fsrs = await getScheduler();
  const before = fsrsState(fsrs.newCard({ now }));
  const [card] = await q
    .insert(schema.card)
    .values({ learnerId, wordId, ...before, origin, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: schema.card.id });
  if (!card) return null;
  const after = fsrsState(
    fsrs.review({ card: { ...before, cardId: card.id }, grade: fsrsGrades[rating], now }).card,
  );
  await q.update(schema.card).set(after).where(eq(schema.card.id, card.id));
  const [log] = await q
    .insert(schema.reviewLog)
    .values({ cardId: card.id, rating, reviewedAt: now, before, after })
    .returning({ id: schema.reviewLog.id });
  return log.id;
}

export async function getLearner(db: Db, learnerId: string) {
  const [learner] = await db
    .select()
    .from(schema.learner)
    .where(eq(schema.learner.id, learnerId));
  if (!learner) throw new Error(`No Learner "${learnerId}"`);
  return learner;
}

/** How long each Rating of `card` at `now` would put off its next review. */
async function previewIntervals(
  card: FsrsState & { cardId: string },
  now: Date,
): Promise<Record<Rating, number>> {
  const fsrs = await getScheduler();
  return Object.fromEntries(
    RATINGS.map((rating) => {
      const { dueAt } = fsrs.review({ card, grade: fsrsGrades[rating], now }).card;
      return [rating, dueAt.getTime() - now.getTime()];
    }),
  ) as Record<Rating, number>;
}

/** A row with a Word's fields as the item Daily Review shows. */
function reviewItem(
  row: { wordId: string } & ReviewWord,
  isNew: boolean,
  intervals: Record<Rating, number>,
): ReviewItem {
  return {
    wordId: row.wordId,
    isNew,
    intervals,
    word: {
      term: row.term,
      partOfSpeech: row.partOfSpeech,
      meaning: row.meaning,
      ipaUk: row.ipaUk,
      ipaUs: row.ipaUs,
      example: row.example,
      exampleTranslation: row.exampleTranslation,
    },
  };
}

/**
 * The Learner's Cards due today from Enrollments that are not paused,
 * soonest first: Cards in review are due for the whole day, Cards in
 * learning or relearning steps once their step is up (`dueNow`) and ahead
 * of time otherwise (`later`).
 */
async function dueCardsToday(q: Db, learner: Learner, now: Date) {
  const cards = await q
    .select({
      wordId: schema.word.id,
      ...wordFields,
      scheduleStatus: schema.card.scheduleStatus,
      dueAt: schema.card.dueAt,
    })
    .from(schema.card)
    .innerJoin(schema.word, eq(schema.word.id, schema.card.wordId))
    .where(
      and(
        eq(schema.card.learnerId, learner.id),
        lt(schema.card.dueAt, startOfNextDay(now, learner.timezone)),
        cardInActiveEnrollment(q, learner.id),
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

/** How many of the Learner's Cards are still due today. */
export async function dueCountToday(q: Db, learner: Learner, now: Date) {
  const { dueNow, later } = await dueCardsToday(q, learner, now);
  return dueNow.length + later.length;
}

export function dailyReviews({ db, clock }: CoreDeps) {
  /**
   * The new Words the Learner can still be introduced to today, in order,
   * from Enrollments that are not paused. Each Deck gives its Words in Deck
   * order; Decks take turns, starting with the one whose last Word was
   * introduced longest ago. A Word several Decks share comes once.
   */
  async function newWordsToday(q: Db, learner: Learner, now: Date) {
    const introduced = await q.$count(
      schema.card,
      and(
        eq(schema.card.learnerId, learner.id),
        gte(schema.card.createdAt, startOfDay(now, learner.timezone)),
      ),
    );
    const remaining = Math.max(learner.newWordLimit - introduced, 0);
    if (remaining === 0) return [];

    const decks = await q
      .select({
        deckId: schema.enrollment.deckId,
        lastIntroduced: max(schema.card.seq),
      })
      .from(schema.enrollment)
      .leftJoin(
        schema.deckWord,
        eq(schema.deckWord.deckId, schema.enrollment.deckId),
      )
      .leftJoin(
        schema.card,
        and(
          eq(schema.card.wordId, schema.deckWord.wordId),
          eq(schema.card.learnerId, learner.id),
        ),
      )
      .where(
        and(
          eq(schema.enrollment.learnerId, learner.id),
          isNull(schema.enrollment.pausedAt),
        ),
      )
      .groupBy(schema.enrollment.id)
      .orderBy(asc(schema.enrollment.seq));

    const turns = await Promise.all(
      decks.map(async ({ deckId, lastIntroduced }) => ({
        lastTurn: lastIntroduced ?? 0,
        words: await q
          .select({ wordId: schema.word.id, ...wordFields })
          .from(schema.deckWord)
          .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
          .where(
            and(
              eq(schema.deckWord.deckId, deckId),
              notExists(
                q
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
          .orderBy(asc(schema.deckWord.position))
          .limit(remaining),
      })),
    );

    // Card seqs start at 1, so turns taken here come after every real one.
    let turn = Math.max(0, ...turns.map((t) => t.lastTurn)) + 1;
    const picked = [];
    const pickedIds = new Set<string>();
    while (picked.length < remaining) {
      // A Word already picked from another Deck is no turn for this one.
      for (const t of turns) {
        while (t.words.length > 0 && pickedIds.has(t.words[0].wordId)) t.words.shift();
      }
      let next: (typeof turns)[number] | undefined;
      for (const t of turns) {
        // Strict < keeps Enrollment order among Decks tied on their last turn.
        if (t.words.length > 0 && (!next || t.lastTurn < next.lastTurn)) next = t;
      }
      if (!next) break;
      const word = next.words.shift()!;
      picked.push(word);
      pickedIds.add(word.wordId);
      next.lastTurn = turn++;
    }
    return picked;
  }

  /** The Learner's undoable Rating, if they made it today. */
  async function undoableRating(q: Db, learner: Learner, now: Date) {
    if (!learner.undoableReviewLogId) return undefined;
    const [log] = await q
      .select({
        id: schema.reviewLog.id,
        cardId: schema.reviewLog.cardId,
        before: schema.reviewLog.before,
      })
      .from(schema.reviewLog)
      .where(
        and(
          eq(schema.reviewLog.id, learner.undoableReviewLogId),
          gte(schema.reviewLog.reviewedAt, startOfDay(now, learner.timezone)),
        ),
      );
    return log;
  }

  return {
    /**
     * Today's Daily Review for the Learner and what to show next: Cards due
     * now, then new Words, then Cards whose learning step is not up yet.
     */
    async dailyReview(learnerId: string): Promise<DailyReview> {
      const now = clock.now();
      const learner = await getLearner(db, learnerId);
      const [{ dueNow, later }, newWords, undoable] = await Promise.all([
        dueCardsToday(db, learner, now),
        newWordsToday(db, learner, now),
        undoableRating(db, learner, now),
      ]);

      const nextCard = dueNow[0] ?? (newWords.length === 0 ? later[0] : undefined);
      let next: ReviewItem | null = null;
      if (nextCard) {
        const [card] = await db
          .select()
          .from(schema.card)
          .where(
            and(
              eq(schema.card.learnerId, learnerId),
              eq(schema.card.wordId, nextCard.wordId),
            ),
          );
        next = reviewItem(nextCard, false, await previewIntervals({ ...fsrsState(card), cardId: card.id }, now));
      } else if (newWords.length > 0) {
        const fsrs = await getScheduler();
        next = reviewItem(
          newWords[0],
          true,
          await previewIntervals({ ...fsrsState(fsrs.newCard({ now })), cardId: "new" }, now),
        );
      }

      return {
        dueCount: dueNow.length + later.length,
        newCount: newWords.length,
        next,
        canUndo: undoable !== undefined,
      };
    },

    /**
     * Records the Learner's Rating of a Word's Card and schedules its next
     * review. A new Word becomes a Card on its first Rating.
     */
    async rate(learnerId: string, wordId: string, rating: Rating): Promise<void> {
      const now = clock.now();
      const fsrs = await getScheduler();

      await db.transaction(async (tx) => {
        // Locking the Learner serializes their Ratings, so racing requests
        // cannot both introduce a Word over the limit or rate a Card twice.
        const [learner] = await tx
          .select()
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        if (!learner) throw new Error(`No Learner "${learnerId}"`);

        let [card] = await tx
          .select()
          .from(schema.card)
          .where(
            and(eq(schema.card.learnerId, learnerId), eq(schema.card.wordId, wordId)),
          );
        if (card) {
          const { dueNow, later } = await dueCardsToday(tx, learner, now);
          if (![...dueNow, ...later].some((c) => c.wordId === wordId)) {
            throw new Error(`The Card for Word "${wordId}" is not due today`);
          }
        } else {
          const newWords = await newWordsToday(tx, learner, now);
          if (!newWords.some((w) => w.wordId === wordId)) {
            throw new Error(`Word "${wordId}" is not a new Word for today`);
          }
          [card] = await tx
            .insert(schema.card)
            .values({
              learnerId,
              wordId,
              ...fsrsState(fsrs.newCard({ now })),
              createdAt: now,
            })
            .returning();
        }

        const before = fsrsState(card);
        const after = fsrsState(
          fsrs.review({
            card: { ...before, cardId: card.id },
            grade: fsrsGrades[rating],
            now,
          }).card,
        );
        await tx.update(schema.card).set(after).where(eq(schema.card.id, card.id));
        const [log] = await tx
          .insert(schema.reviewLog)
          .values({ cardId: card.id, rating, reviewedAt: now, before, after })
          .returning({ id: schema.reviewLog.id });
        await tx
          .update(schema.learner)
          .set({ undoableReviewLogId: log.id })
          .where(eq(schema.learner.id, learnerId));
        await recordStudiedDay(tx, learner, now, {
          reviewLogId: log.id,
          dueCount: await dueCountToday(tx, learner, now),
        });
      });
    },

    /**
     * Takes back the Learner's latest Rating, if they made it today: its
     * Card gets the FSRS state it had before and the Rating leaves the review
     * log. A new Word rated for the first time becomes a new Word again. Only
     * one Rating can be taken back; the next one becomes undoable once the
     * Learner rates again.
     * Returns whether there was a Rating to take back.
     */
    async undoLastRating(learnerId: string): Promise<boolean> {
      const now = clock.now();
      return db.transaction(async (tx) => {
        // Locked like in `rate`, so an undo cannot race a Rating.
        const [learner] = await tx
          .select()
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        if (!learner) throw new Error(`No Learner "${learnerId}"`);
        const last = await undoableRating(tx, learner, now);
        if (!last) return false;

        await tx
          .update(schema.learner)
          .set({ undoableReviewLogId: null })
          .where(eq(schema.learner.id, learnerId));

        const before = reviveState(last.before);
        if (before.scheduleStatus === "new") {
          // The Rating made the Card: removing it removes its log too.
          await tx.delete(schema.card).where(eq(schema.card.id, last.cardId));
        } else {
          await tx.update(schema.card).set(before).where(eq(schema.card.id, last.cardId));
          await tx.delete(schema.reviewLog).where(eq(schema.reviewLog.id, last.id));
        }
        // A Studied Day made by this Rating goes with it.
        return true;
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
