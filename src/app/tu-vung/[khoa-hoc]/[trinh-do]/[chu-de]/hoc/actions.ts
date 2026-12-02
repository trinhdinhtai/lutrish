"use server";

import { NewWordLimitError, type LessonResult } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

// These actions leave the page as it is: the Learn Session keeps its place
// in the browser while the Learner sorts Words.

function checkWordId(wordId: unknown): asserts wordId is string {
  if (typeof wordId !== "string") throw new Error("Invalid Word id");
}

/** Biết rồi. */
export async function markWordKnownAction(wordId: string) {
  checkWordId(wordId);
  const { learner } = await requireLearner();
  await core.markWordKnown(learner.id, wordId);
}

/** Bỏ qua. */
export async function skipWordAction(wordId: string) {
  checkWordId(wordId);
  const { learner } = await requireLearner();
  await core.skipWord(learner.id, wordId);
}

/** Makes the Words of a finished lesson the Learner's Cards. */
export async function finishLessonAction(
  results: LessonResult[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (
    !Array.isArray(results) ||
    !results.every(
      (r) =>
        typeof r?.wordId === "string" &&
        typeof r.missed === "boolean" &&
        typeof r.remembered === "boolean",
    )
  ) {
    throw new Error("Invalid lesson results");
  }
  const { learner } = await requireLearner();
  try {
    await core.finishLesson(
      learner.id,
      results.map(({ wordId, missed, remembered }) => ({ wordId, missed, remembered })),
    );
    return { ok: true };
  } catch (error) {
    if (error instanceof NewWordLimitError) {
      return { ok: false, error: "Hôm nay bạn đã học đủ số từ mới tối đa. Hãy quay lại vào ngày mai." };
    }
    throw error;
  }
}
