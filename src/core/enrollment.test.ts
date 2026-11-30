import { describe, expect, it } from "vitest";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

function deck(slug: string) {
  return {
    slug,
    title: slug,
    description: `Bộ từ ${slug}.`,
    words: [
      {
        key: "agenda",
        term: "agenda",
        partOfSpeech: "n",
        meaning: "chương trình họp",
        ipa: "/əˈdʒendə/",
        example: "What is on the agenda?",
        exampleTranslation: "Chương trình họp có gì?",
      },
    ],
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
});
