"use server";

import {
  DictationLineNotRightError,
  type DictationAnswer,
  type DictationProgress,
  type DictationRunLine,
} from "@/core";
import { isUuid } from "@/app/quan-ly/bai-doc/labels";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type SaveDictationLineState = { ok: true; progress: DictationProgress } | { ok: false; error: string };

/**
 * Saves how one Dictation Line went. It leaves the page as it is: the
 * browser keeps the Learner's place and what they typed.
 */
export async function saveDictationLineAction(
  line: DictationRunLine,
  answer: DictationAnswer,
): Promise<SaveDictationLineState> {
  const { learner } = await requireLearner();
  if (
    typeof line?.lessonId !== "string" ||
    !isUuid(line.lessonId) ||
    !Number.isInteger(line.run) ||
    !Number.isInteger(line.position) ||
    !(answer?.outcome === "answer-seen" || (answer?.outcome === "typed-right" && typeof answer.typed === "string"))
  ) {
    throw new Error("Invalid Dictation Line");
  }
  try {
    const progress = await core.saveDictationLine(learner.id, line, answer);
    return progress ? { ok: true, progress } : { ok: false, error: "Bài này hiện không còn được đăng nên chưa lưu được." };
  } catch (error) {
    if (error instanceof DictationLineNotRightError) {
      return { ok: false, error: "Câu này vừa được sửa. Hãy tải lại trang để làm tiếp." };
    }
    throw error;
  }
}
