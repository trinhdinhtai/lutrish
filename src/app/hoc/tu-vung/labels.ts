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
