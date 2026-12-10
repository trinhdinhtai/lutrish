import { DICTATION_LESSON_STATUSES, type DictationLessonStatus, type DictationLessonToStudy } from "@/core";

/** A Dictation Lesson's status as the Learner reads it. */
export const STATUS_LABELS: Record<DictationLessonStatus, string> = {
  "not-started": "Chưa làm",
  "in-progress": "Đang dở",
  completed: "Đã hoàn thành",
};

/** A Dictation Lesson's status as the address spells it. */
export const STATUS_SLUGS: Record<DictationLessonStatus, string> = {
  "not-started": "chua-lam",
  "in-progress": "dang-do",
  completed: "da-hoan-thanh",
};

export const STATUS_SLUG_VALUES = DICTATION_LESSON_STATUSES.map((status) => STATUS_SLUGS[status]);

export function statusFromSlug(slug: string | null | undefined): DictationLessonStatus | undefined {
  return DICTATION_LESSON_STATUSES.find((status) => STATUS_SLUGS[status] === slug);
}

/** How far a Learner is with a Dictation Lesson, under its title: "12 câu · 40% · Hoàn thành 2 lần". */
export function lessonDetail({
  lineCount,
  status,
  percent,
  completions,
}: Pick<DictationLessonToStudy, "lineCount" | "status" | "percent" | "completions">): string {
  return [
    `${lineCount} câu`,
    status === "in-progress" ? `Đang làm ${percent}%` : null,
    completions > 0 ? `Hoàn thành ${completions} lần` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
