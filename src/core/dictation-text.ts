/**
 * The words of a Dictation Line as Dictation compares them: letter case,
 * punctuation, apostrophes (straight, curly or alike) and extra spaces do not
 * count, and a hyphen or dash counts as a space. "Well-known, isn't it?"
 * is ["well", "known", "isnt", "it"].
 */
export function dictationWords(text: string): string[] {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’‘`\u02BC\u00B4\u2032]/g, "")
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
    if (startsWith(words, start, wanted)) return start;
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

/**
 * Whether `typed` is the Dictation Line `line`, compared as dictationWords
 * does. Wherever the phrase of an Accepted Spelling stands in the line,
 * that spelling is right too, so "its" is right for "it's" but "it is" is
 * not. Pure, so the browser and the core grade alike.
 */
export function isDictationRight(
  line: { english: string; acceptedSpellings: { phrase: string; spelling: string }[] },
  typed: string,
): boolean {
  const words = dictationWords(line.english);
  const typedWords = dictationWords(typed);
  if (typedWords.length === 0) return false;
  const spellings = line.acceptedSpellings
    .map(({ phrase, spelling }) => ({ phrase: dictationWords(phrase), spelling: dictationWords(spelling) }))
    // Without words, one would let its phrase be left out.
    .filter(({ phrase, spelling }) => phrase.length > 0 && spelling.length > 0);

  // For each word of the line, how many typed words can stand for all the
  // words before it: several answers, as spellings differ in length.
  const reached = Array.from({ length: words.length + 1 }, () => new Set<number>());
  reached[0].add(0);
  for (let at = 0; at < words.length; at++) {
    const ways = [
      { phrase: [words[at]], spelling: [words[at]] },
      ...spellings.filter(({ phrase }) => startsWith(words, at, phrase)),
    ];
    for (const typedAt of reached[at]) {
      for (const { phrase, spelling } of ways) {
        if (startsWith(typedWords, typedAt, spelling)) {
          reached[at + phrase.length].add(typedAt + spelling.length);
        }
      }
    }
  }
  return reached[words.length].has(typedWords.length);
}

/** Whether `wanted` stands in `words` from index `at`. */
function startsWith(words: string[], at: number, wanted: string[]): boolean {
  return wanted.every((word, i) => words[at + i] === word);
}
