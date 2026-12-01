/** One Curated Deck file as the operator writes it. */
export type CuratedDeckFile = {
  slug: string;
  title: string;
  description: string;
  words: CuratedWordInput[];
};

export type CuratedWordInput = {
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipa: string;
  example: string;
  exampleTranslation: string;
};

export const PARTS_OF_SPEECH = [
  "n",
  "v",
  "adj",
  "adv",
  "prep",
  "conj",
  "pron",
  "det",
  "phrase",
  "phrasal verb",
];

/** Thrown when deck files are malformed. Nothing is imported. */
export class CuratedDeckValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid Curated Deck files:\n${problems.join("\n")}`);
    this.name = "CuratedDeckValidationError";
  }
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DECK_FIELDS = ["slug", "title", "description", "words"];
const WORD_TEXT_FIELDS = [
  "term",
  "meaning",
  "ipa",
  "example",
  "exampleTranslation",
] as const;
const WORD_FIELDS = ["partOfSpeech", ...WORD_TEXT_FIELDS];

/** A term with single spaces between its words and none around them. */
export function normalizeTerm(term: string) {
  return term.trim().replace(/\s+/g, " ");
}

/**
 * What makes two Words the same Word: the term, whatever its case and extra
 * spaces, and the part of speech.
 */
export function sameWordKey(term: string, partOfSpeech: string) {
  return `${normalizeTerm(term).toLowerCase()} (${partOfSpeech})`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown) {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Checks deck files and returns them typed, or throws a
 * CuratedDeckValidationError listing every problem with its file and place.
 */
export function parseCuratedDeckFiles(
  files: { source: string; content: unknown }[],
): CuratedDeckFile[] {
  const problems: string[] = [];
  const slugSources = new Map<string, string>();

  for (const { source, content } of files) {
    const problem = (path: string, message: string) =>
      problems.push(`${source}: ${path ? `${path}: ` : ""}${message}`);

    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }

    const { slug } = content;
    if (typeof slug !== "string" || !SLUG.test(slug)) {
      problem("slug", "must be lowercase letters, digits and dashes");
    } else if (slugSources.has(slug)) {
      problem("slug", `"${slug}" is already used by ${slugSources.get(slug)}`);
    } else {
      slugSources.set(slug, source);
    }
    for (const field of ["title", "description"]) {
      if (!isText(content[field])) problem(field, "must be a non-empty string");
    }
    for (const field of Object.keys(content)) {
      if (!DECK_FIELDS.includes(field)) problem(field, "unknown field");
    }

    if (!Array.isArray(content.words)) {
      problem("words", "must be a list");
      continue;
    }
    const seen = new Set<string>();
    content.words.forEach((word: unknown, i) => {
      const at = `words[${i}]`;
      if (!isObject(word)) {
        problem(at, "must be an object");
        return;
      }
      if (!PARTS_OF_SPEECH.includes(word.partOfSpeech as string)) {
        problem(
          `${at}.partOfSpeech`,
          `must be one of ${PARTS_OF_SPEECH.join(", ")} (got ${JSON.stringify(word.partOfSpeech)})`,
        );
      }
      for (const field of WORD_TEXT_FIELDS) {
        if (!isText(word[field])) {
          problem(`${at}.${field}`, "must be a non-empty string");
        }
      }
      for (const field of Object.keys(word)) {
        if (!WORD_FIELDS.includes(field)) {
          problem(`${at}.${field}`, "unknown field");
        }
      }
      if (isText(word.term) && typeof word.partOfSpeech === "string") {
        const key = sameWordKey(word.term as string, word.partOfSpeech);
        if (seen.has(key)) problem(at, `"${key}" is already in this Deck`);
        seen.add(key);
      }
    });
  }

  if (problems.length > 0) throw new CuratedDeckValidationError(problems);
  return files.map((f) => f.content as CuratedDeckFile);
}
