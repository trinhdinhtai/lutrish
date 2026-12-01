import { describe, expect, it } from "vitest";
import { CuratedDeckValidationError } from ".";
import { createTestCore, deckFile, wordInput as word } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

const meetings = {
  slug: "hop-hanh",
  title: "Họp hành",
  description: "Từ vựng dùng trong các cuộc họp.",
  words: [word("agenda"), word("minutes")],
};

const email = {
  slug: "email",
  title: "Email & Giao tiếp công việc",
  description: "Viết và đọc email công việc.",
  words: [word("attach", { partOfSpeech: "v" })],
};

function file(content: unknown, source = "deck.json") {
  return { source, content };
}

/** The ids of the Words a published Deck shows, in order. */
async function wordIdsOf(
  core: Awaited<ReturnType<typeof createTestCore>>["core"],
  slug: string,
) {
  return (await core.getCuratedDeck(slug))!.words.map((w) => w.id);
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

  it("creates each Word with its meaning, IPA and example, in file order", async () => {
    const { core } = await createTestCore({ now });

    await core.importCuratedDecks([
      file({ ...email, words: [word("attach", { partOfSpeech: "v" }), word("reply")] }),
    ]);

    const deck = await core.getCuratedDeck("email");
    expect(deck?.words).toEqual([
      {
        id: expect.any(String),
        term: "attach",
        partOfSpeech: "v",
        meaning: "nghĩa của attach",
        ipa: "/attach/",
        example: "This is the attach.",
        exampleTranslation: "Đây là attach.",
      },
      expect.objectContaining({ term: "reply" }),
    ]);
  });

  it("puts a Word listed by two Decks in the Word Library once", async () => {
    const { core } = await createTestCore({ now });

    await core.importCuratedDecks([
      file(deckFile("hop-hanh", ["agenda", "meeting"]).content),
      file(deckFile("cong-so", ["meeting"]).content),
    ]);

    const [, meeting] = await wordIdsOf(core, "hop-hanh");
    expect(await wordIdsOf(core, "cong-so")).toEqual([meeting]);
  });

  it("matches the same Word by term, whatever its case and extra spaces, and part of speech", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(deckFile("hop-hanh", ["follow up"]).content)]);

    await core.importCuratedDecks([
      file({
        ...email,
        words: [
          word("  Follow   Up "),
          word("follow up", { partOfSpeech: "phrasal verb" }),
        ],
      }),
    ]);

    const [followUp] = await wordIdsOf(core, "hop-hanh");
    const [same, verb] = await wordIdsOf(core, "email");
    expect(same).toBe(followUp);
    expect(verb).not.toBe(followUp);
  });

  it("keeps a Library Word as it is when a new Deck lists it differently", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(meetings)]);

    await core.importCuratedDecks([
      file({ ...email, words: [word("agenda", { meaning: "nghị trình" })] }),
    ]);

    const [agenda] = (await core.getCuratedDeck("email"))!.words;
    expect(agenda.meaning).toBe("nghĩa của agenda");
  });

  it("skips a Deck that already exists, leaving it as it was", async () => {
    const { core } = await createTestCore({ now });
    await core.importCuratedDecks([file(meetings)]);
    const before = await core.getCuratedDeck("hop-hanh");

    await core.importCuratedDecks([
      file({
        ...meetings,
        title: "Cuộc họp",
        words: [word("agenda", { meaning: "nghị trình" }), word("deadline")],
      }),
    ]);

    expect(await core.getCuratedDeck("hop-hanh")).toEqual(before);
  });

  it("reports what each import created, reused and skipped", async () => {
    const { core } = await createTestCore({ now });

    expect(await core.importCuratedDecks([file(meetings), file(email)])).toEqual({
      decks: { created: 2, skipped: [] },
      words: { created: 3, reused: 0 },
    });

    expect(
      await core.importCuratedDecks([
        file(meetings),
        file(deckFile("cong-so", ["agenda", "attach", "deadline"]).content),
      ]),
    ).toEqual({
      decks: { created: 1, skipped: ["hop-hanh"] },
      words: { created: 2, reused: 1 },
    });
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
                word("agenda", { partOfSpeech: "noun" }),
                { ...word(""), exmple: "typo" },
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

    it("rejects the same Word twice in a Deck and repeated Deck slugs", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importCuratedDecks([
            file(
              { ...meetings, words: [...meetings.words, word(" Agenda ")] },
              "a.json",
            ),
            file(meetings, "b.json"),
          ]),
        ),
      ).toEqual([
        'a.json: words[2]: "agenda (n)" is already in this Deck',
        'b.json: slug: "hop-hanh" is already used by a.json',
      ]);
    });
  });
});
