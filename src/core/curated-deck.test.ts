import { describe, expect, it } from "vitest";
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
        wordCount: 1,
      },
      {
        slug: "hop-hanh",
        title: "Họp hành",
        description: "Từ vựng dùng trong các cuộc họp.",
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
});
