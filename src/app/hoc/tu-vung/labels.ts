import { LEVEL_SCALES, type LevelScale } from "@/core";

/** The CEFR level ETS maps each TOEIC score range to, in scale order. */
const TOEIC_CEFR = ["A1", "A2", "B1", "B2", "C1"];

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
  num: "số từ",
  interj: "thán từ",
  phrase: "cụm từ",
  "phrasal verb": "cụm động từ",
};

export function partOfSpeechLabel(partOfSpeech: string) {
  return PARTS_OF_SPEECH[partOfSpeech] ?? partOfSpeech;
}

/**
 * A level label of a Course's scale as Learners read it: "B1",
 * "Band 6.0–6.5" or "550–784 điểm (B1)".
 */
export function levelLabel(scale: LevelScale, level: string) {
  const range = level.replace("-", "–");
  switch (scale) {
    case "cefr":
      return level;
    case "ielts":
      return `Band ${range}`;
    case "toeic": {
      const cefr = TOEIC_CEFR[(LEVEL_SCALES.toeic as readonly string[]).indexOf(level)];
      return cefr ? `${range} điểm (${cefr})` : `${range} điểm`;
    }
  }
}

/**
 * A Curated Deck as people read it where Decks of several Courses are
 * listed: its Topic, then its Course and level, as
 * "Ăn uống · TOEIC 120–224 điểm (A1)".
 */
export function deckLabel(deck: {
  topic: { name: string };
  course: { title: string; levelScale: LevelScale };
  level: string;
}) {
  return `${deck.topic.name} · ${deck.course.title} ${levelLabel(deck.course.levelScale, deck.level)}`;
}
