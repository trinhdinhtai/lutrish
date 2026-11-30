import { describe, expect, it } from "vitest";
import { CuratedDeckValidationError } from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

function word(key: string, term: string, overrides: Record<string, string> = {}) {
  return {
    key,
    term,
    partOfSpeech: "n",
    meaning: `nghĩa của ${term}`,
    ipa: `/${term}/`,
    example: `This is the ${term}.`,
    exampleTranslation: `Đây là ${term}.`,
    ...overrides,
  };
}

const meetings = {
  slug: "hop-hanh",
  title: "Họp hành",
  description: "Từ vựng dùng trong các cuộc họp.",
  words: [word("agenda", "agenda"), word("minutes", "minutes")],
};

const email = {
  slug: "email",
  title: "Email & Giao tiếp công việc",
  description: "Viết và đọc email công việc.",
  words: [word("attach", "attach", { partOfSpeech: "v" })],
};

function file(content: unknown, source = "deck.json") {
  return { source, content };
}

describe("Curated Deck import", () => {
  it("creates Curated Decks that Learners see with topic and Word count", async () => {
    const { core } = await createTestCore({ now });

    await core.importCuratedDecks([file(email), file(meetings)]);

    expect(await core.listCuratedDecks()).toEqual([
      {
        slug: "email",
        title: "Email & Giao tiếp công việc",
        description: "Viết và đọc email công việc.",
        topic: null,
        wordCount: 1,
      },
      {
        slug: "hop-hanh",
        title: "Họp hành",
        description: "Từ vựng dùng trong các cuộc họp.",
        topic: null,
        wordCount: 2,
      },
    ]);
  });

  it("creates each Word with its meaning, IPA and example", async () => {
    const { core } = await createTestCore({ now });

    await core.importCuratedDecks([file(email)]);

    const deck = await core.getCuratedDeck("email");
    expect(deck?.words).toEqual([
      {
        id: expect.any(String),
        key: "attach",
        term: "attach",
        partOfSpeech: "v",
        meaning: "nghĩa của attach",
        ipa: "/attach/",
        example: "This is the attach.",
        exampleTranslation: "Đây là attach.",
      },
    ]);
  });

  it("updates edited Words and Decks in place on re-import", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(meetings)]);
    const before = await core.getCuratedDeck("hop-hanh");

    await core.importCuratedDecks([
      file({
        ...meetings,
        title: "Họp hành & thảo luận",
        words: [
          word("agenda", "agenda", { meaning: "chương trình họp" }),
          meetings.words[1],
        ],
      }),
    ]);

    const after = await core.getCuratedDeck("hop-hanh");
    expect(after?.title).toBe("Họp hành & thảo luận");
    expect(after?.words[0]).toEqual({
      ...before?.words[0],
      meaning: "chương trình họp",
    });
    expect(after?.words[1]).toEqual(before?.words[1]);
    expect(await core.listCuratedDecks()).toHaveLength(1);
  });

  it("adds Words that are new to a Deck, in file order", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(meetings)]);

    await core.importCuratedDecks([
      file({
        ...meetings,
        words: [meetings.words[0], word("deadline", "deadline"), meetings.words[1]],
      }),
    ]);

    const deck = await core.getCuratedDeck("hop-hanh");
    expect(deck?.words.map((w) => w.key)).toEqual([
      "agenda",
      "deadline",
      "minutes",
    ]);
  });

  it("retires Words removed from a file and leaves them out of the Deck", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(meetings)]);

    await core.importCuratedDecks([
      file({ ...meetings, words: [meetings.words[1]] }),
    ]);

    const deck = await core.getCuratedDeck("hop-hanh");
    expect(deck?.words.map((w) => w.key)).toEqual(["minutes"]);
    expect(await core.listCuratedDecks()).toMatchObject([
      { slug: "hop-hanh", wordCount: 1 },
    ]);
  });

  it("keeps a retired Word, bringing the same Word back when it returns to the file", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(meetings)]);
    const [agenda] = (await core.getCuratedDeck("hop-hanh"))!.words;

    await core.importCuratedDecks([
      file({ ...meetings, words: [meetings.words[1]] }),
    ]);
    await core.importCuratedDecks([file(meetings)]);

    const deck = await core.getCuratedDeck("hop-hanh");
    expect(deck?.words[0]).toEqual(agenda);
  });

  it("reports what each import changed", async () => {
    const { core } = await createTestCore({ now });

    expect(await core.importCuratedDecks([file(meetings), file(email)])).toEqual(
      {
        decks: { created: 2, updated: 0 },
        words: { created: 3, updated: 0, retired: 0 },
      },
    );

    expect(
      await core.importCuratedDecks([
        file({ ...meetings, title: "Cuộc họp", words: [meetings.words[0]] }),
        file({
          ...email,
          words: [
            word("attach", "attach", { partOfSpeech: "v", ipa: "/əˈtætʃ/" }),
            word("reply", "reply", { partOfSpeech: "v" }),
          ],
        }),
      ]),
    ).toEqual({
      decks: { created: 0, updated: 1 },
      words: { created: 1, updated: 1, retired: 1 },
    });
  });

  it("changes nothing when the same files are imported twice in a row", async () => {
    const { core, clock } = await createTestCore({ now });
    const files = [file(meetings), file(email)];
    await core.importCuratedDecks(files);
    const decks = await core.listCuratedDecks();
    const words = await core.getCuratedDeck("hop-hanh");

    clock.set(new Date("2026-12-01T08:00:00Z"));
    const summary = await core.importCuratedDecks(files);

    expect(summary).toEqual({
      decks: { created: 0, updated: 0 },
      words: { created: 0, updated: 0, retired: 0 },
    });
    expect(await core.listCuratedDecks()).toEqual(decks);
    expect(await core.getCuratedDeck("hop-hanh")).toEqual(words);
  });

  describe("validation", () => {
    async function problemsOf(promise: Promise<unknown>) {
      const error = await promise.then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(CuratedDeckValidationError);
      return (error as CuratedDeckValidationError).problems;
    }

    it("names the file and place of every problem, and imports nothing", async () => {
      const { core } = await createTestCore({ now });

      const problems = await problemsOf(
        core.importCuratedDecks([
          file(email, "email.json"),
          file(
            {
              slug: "Họp Hành",
              description: "",
              words: [
                word("agenda", "agenda", { partOfSpeech: "noun" }),
                { ...word("minutes", ""), exmple: "typo" },
              ],
            },
            "hop-hanh.json",
          ),
        ]),
      );

      expect(problems).toEqual([
        "hop-hanh.json: slug: must be lowercase letters, digits and dashes",
        "hop-hanh.json: title: must be a non-empty string",
        "hop-hanh.json: description: must be a non-empty string",
        'hop-hanh.json: words[0].partOfSpeech: must be one of n, v, adj, adv, prep, conj, pron, det, phrase, phrasal verb (got "noun")',
        "hop-hanh.json: words[1].term: must be a non-empty string",
        "hop-hanh.json: words[1].exmple: unknown field",
      ]);
      expect(await core.listCuratedDecks()).toEqual([]);
    });

    it("rejects files that are not deck objects", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importCuratedDecks([
            file([], "list.json"),
            file({ ...email, words: "attach" }, "email.json"),
          ]),
        ),
      ).toEqual([
        "list.json: must be an object",
        "email.json: words: must be a list",
      ]);
    });

    it("rejects repeated Word keys in a Deck and repeated Deck slugs", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importCuratedDecks([
            file(
              { ...meetings, words: [...meetings.words, meetings.words[0]] },
              "a.json",
            ),
            file(meetings, "b.json"),
          ]),
        ),
      ).toEqual([
        'a.json: words[2].key: "agenda" is already used in this Deck',
        'b.json: slug: "hop-hanh" is already used by a.json',
      ]);
    });
  });
});
