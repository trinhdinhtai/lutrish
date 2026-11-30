import { describe, expect, it } from "vitest";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

function deck(slug: string, terms = ["agenda"]) {
  return {
    slug,
    title: slug,
    description: `Bộ từ ${slug}.`,
    words: terms.map((term) => ({
      key: term,
      term,
      partOfSpeech: "n",
      meaning: `nghĩa của ${term}`,
      ipa: `/${term}/`,
      example: `This is the ${term}.`,
      exampleTranslation: `Đây là ${term}.`,
    })),
  };
}

async function setup() {
  const test = await createTestCore({ now });
  await test.core.importCuratedDecks([
    { source: "hop-hanh.json", content: deck("hop-hanh") },
    { source: "email.json", content: deck("email") },
  ]);
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  return { ...test, learner };
}

describe("Enrollment", () => {
  it("lets a Learner enroll in several Curated Decks", async () => {
    const { core, learner } = await setup();

    await core.enroll(learner.id, "hop-hanh");
    await core.enroll(learner.id, "email");

    expect((await core.enrolledDeckSlugs(learner.id)).sort()).toEqual([
      "email",
      "hop-hanh",
    ]);
  });

  it("keeps a single Enrollment when the Learner enrolls twice", async () => {
    const { core, learner } = await setup();

    await core.enroll(learner.id, "hop-hanh");
    await core.enroll(learner.id, "hop-hanh");

    expect(await core.enrolledDeckSlugs(learner.id)).toEqual(["hop-hanh"]);
  });

  it("is separate for each Learner", async () => {
    const { core, signUp, learner } = await setup();
    const minh = await core.ensureLearner(await signUp("minh@example.com"));

    await core.enroll(learner.id, "hop-hanh");

    expect(await core.enrolledDeckSlugs(minh.id)).toEqual([]);
  });

  it("rejects a Deck that does not exist", async () => {
    const { core, learner } = await setup();

    await expect(core.enroll(learner.id, "khong-co")).rejects.toThrow(
      'No Curated Deck "khong-co"',
    );
  });

  describe("progress", () => {
    it("counts the Words of each Deck that became Cards, and which Enrollments are paused", async () => {
      const { core, learner } = await setup();
      await core.importCuratedDecks([
        { source: "hop-hanh.json", content: deck("hop-hanh", ["agenda", "minutes", "deadline"]) },
      ]);
      await core.enroll(learner.id, "hop-hanh");
      await core.enroll(learner.id, "email");
      await core.pauseEnrollment(learner.id, "email");

      const { next } = await core.dailyReview(learner.id);
      await core.rate(learner.id, next!.wordId, "easy");

      expect(await core.enrollmentsOf(learner.id)).toEqual([
        { deckSlug: "hop-hanh", paused: false, introducedWordCount: 1, wordCount: 3 },
        { deckSlug: "email", paused: true, introducedWordCount: 0, wordCount: 1 },
      ]);
    });

    it("leaves retired Words out of both counts", async () => {
      const { core, learner } = await setup();
      const hopHanh = (terms: string[]) => [
        { source: "hop-hanh.json", content: deck("hop-hanh", terms) },
      ];
      await core.importCuratedDecks(hopHanh(["agenda", "minutes", "deadline"]));
      await core.enroll(learner.id, "hop-hanh");
      for (let i = 0; i < 2; i++) {
        const { next } = await core.dailyReview(learner.id);
        await core.rate(learner.id, next!.wordId, "easy");
      }

      await core.importCuratedDecks(hopHanh(["minutes", "deadline"]));

      expect(await core.enrollmentsOf(learner.id)).toEqual([
        { deckSlug: "hop-hanh", paused: false, introducedWordCount: 1, wordCount: 2 },
      ]);
    });

    it("counts only the Learner's own Cards", async () => {
      const { core, signUp, learner } = await setup();
      const minh = await core.ensureLearner(await signUp("minh@example.com"));
      await core.enroll(learner.id, "hop-hanh");
      await core.enroll(minh.id, "hop-hanh");
      const { next } = await core.dailyReview(minh.id);
      await core.rate(minh.id, next!.wordId, "easy");

      expect(await core.enrollmentsOf(learner.id)).toEqual([
        { deckSlug: "hop-hanh", paused: false, introducedWordCount: 0, wordCount: 1 },
      ]);
    });
  });
});
