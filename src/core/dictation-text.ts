/**
 * The words of a Dictation Line as Dictation compares them: letter case,
 * punctuation, apostrophes (straight or curly) and extra spaces do not
 * count, and a hyphen or dash counts as a space. "Well-known, isn't it?"
 * is ["well", "known", "isnt", "it"].
 */
export function dictationWords(text: string): string[] {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter(Boolean);
}

/**
 * Where the words of `phrase` first stand together, in order, among the
 * words of `line`, as a word index; -1 when they do not, or `phrase` has
 * no words.
 */
export function findPhrase(line: string, phrase: string): number {
  const words = dictationWords(line);
  const wanted = dictationWords(phrase);
  if (wanted.length === 0) return -1;
  for (let start = 0; start + wanted.length <= words.length; start++) {
    if (wanted.every((word, i) => words[start + i] === word)) return start;
  }
  return -1;
}

/**
 * Whether `name` stands in `line` exactly as written, letter case and
 * apostrophes too, as whole words: "Mary" is in "Mary's cat" but not in
 * "Maryland", and "mary" is not in either.
 */
export function spelledIn(line: string, name: string): boolean {
  if (!name) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(line);
}
