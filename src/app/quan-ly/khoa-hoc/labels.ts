import { LEVEL_SCALES, type DeckState, type LevelScale } from "@/core";

export const LEVEL_SCALE_LABELS: Record<LevelScale, string> = {
  cefr: "CEFR (A1 đến C2)",
  ielts: "Band IELTS (4.0 đến 9.0)",
  toeic: "Điểm TOEIC (120 đến 990, A1 đến C1)",
};

export const LEVEL_SCALE_ITEMS = (Object.keys(LEVEL_SCALES) as LevelScale[]).map(
  (scale) => ({ value: scale, label: LEVEL_SCALE_LABELS[scale] }),
);

export function isLevelScale(value: unknown): value is LevelScale {
  return typeof value === "string" && value in LEVEL_SCALES;
}

export const DECK_STATE_LABELS: Record<DeckState, string> = {
  draft: "Nháp",
  published: "Đã đăng",
  hidden: "Đã ẩn",
};

/** The Topic picker's value for a Curated Deck with no Vocabulary Topic. */
export const NO_TOPIC = "none";
