import type { LessonResult } from "@/core";

/**
 * The rounds of a lesson: Trắc nghiệm nghĩa (pick the meaning of a Word)
 * and Lật thẻ (flip the Card, then say Chưa nhớ or Đã nhớ).
 */
export type Round = "choice" | "flip";

/** How many Words a Learner picks Học for before a lesson starts. */
export const LESSON_SIZE = 5;

/** Nạp nhanh: Trắc nghiệm nghĩa, then Lật thẻ. */
export const QUICK_ROUNDS: readonly Round[] = ["choice", "flip"];

/** A lesson on some Words, as it runs in the browser. */
export type Lesson = {
  wordIds: readonly string[];
  rounds: readonly Round[];
  /** The round being played; rounds.length once the lesson is over. */
  roundIndex: number;
  /** The Words still to ask in this round; the first one is asked now. */
  queue: readonly string[];
  /** Words answered wrong in any round. */
  missed: readonly string[];
  /** The answer on Lật thẻ of each Word that had it. */
  remembered: Readonly<Record<string, boolean>>;
};

/** What a lesson asks now, and how far its round has got. */
export type Step = {
  round: Round;
  wordId: string;
  roundIndex: number;
  roundCount: number;
  /** Words of the round answered for good. */
  done: number;
  total: number;
};

export function startLesson(wordIds: readonly string[], rounds = QUICK_ROUNDS): Lesson {
  if (wordIds.length === 0) throw new Error("A lesson has at least one Word");
  return { wordIds, rounds, roundIndex: 0, queue: wordIds, missed: [], remembered: {} };
}

/** What the lesson asks now, or null once it is over. */
export function currentStep(lesson: Lesson): Step | null {
  const { rounds, roundIndex, queue, wordIds } = lesson;
  if (roundIndex >= rounds.length) return null;
  return {
    round: rounds[roundIndex],
    wordId: queue[0],
    roundIndex,
    roundCount: rounds.length,
    done: wordIds.length - new Set(queue).size,
    total: wordIds.length,
  };
}

/**
 * The lesson after the Learner answered the current step: right or wrong
 * in Trắc nghiệm, Đã nhớ or Chưa nhớ on Lật thẻ. A Word answered wrong in
 * Trắc nghiệm is asked again at the end of the round; Lật thẻ asks once.
 */
export function answer(lesson: Lesson, correct: boolean): Lesson {
  const step = currentStep(lesson);
  if (!step) throw new Error("The lesson is over");
  const [wordId, ...rest] = lesson.queue;
  let next: Lesson;
  if (step.round === "flip") {
    next = { ...lesson, queue: rest, remembered: { ...lesson.remembered, [wordId]: correct } };
  } else if (correct) {
    next = { ...lesson, queue: rest };
  } else {
    next = {
      ...lesson,
      queue: [...rest, wordId],
      missed: lesson.missed.includes(wordId) ? lesson.missed : [...lesson.missed, wordId],
    };
  }
  if (next.queue.length > 0) return next;
  return { ...next, roundIndex: next.roundIndex + 1, queue: next.wordIds };
}

/** How each Word went, in lesson order, once the lesson is over. */
export function lessonResults(lesson: Lesson): LessonResult[] {
  if (currentStep(lesson)) throw new Error("The lesson is not over yet");
  return lesson.wordIds.map((wordId) => ({
    wordId,
    missed: lesson.missed.includes(wordId),
    remembered: lesson.remembered[wordId] ?? true,
  }));
}

/**
 * Up to four meanings to choose from for `word` in Trắc nghiệm nghĩa: its
 * own and others from `pool`, no meaning twice, in random order.
 */
export function meaningChoices<W extends { id: string; meaning: string }>(
  word: W,
  pool: readonly W[],
  random: () => number,
  count = 4,
): W[] {
  const seen = new Set([word.meaning]);
  const others = shuffle(pool, random).filter((w) => {
    if (seen.has(w.meaning)) return false;
    seen.add(w.meaning);
    return true;
  });
  return shuffle([word, ...others.slice(0, count - 1)], random);
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
