import type { LevelScale } from "@/core";

/** A part of speech as Learners read it. */
const PARTS_OF_SPEECH: Record<string, string> = {
  n: "danh từ",
  v: "động từ",
  adj: "tính từ",
  adv: "trạng từ",
  prep: "giới từ",
  conj: "liên từ",
  pron: "đại từ",
  det: "từ hạn định",
  phrase: "cụm từ",
  "phrasal verb": "cụm động từ",
};

export function partOfSpeechLabel(partOfSpeech: string) {
  return PARTS_OF_SPEECH[partOfSpeech] ?? partOfSpeech;
}

/**
 * A level label of a Course's scale as Learners read it: "B1",
 * "Band 6.0–6.5" or "470–725 điểm".
 */
export function levelLabel(scale: LevelScale, level: string) {
  const range = level.replace("-", "–");
  switch (scale) {
    case "cefr":
      return level;
    case "ielts":
      return `Band ${range}`;
    case "toeic":
      return `${range} điểm`;
  }
}
