import { describe, expect, it } from "vitest";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Translation preferences", () => {
  it("start at Anh → Việt and A2 for a new Learner", async () => {
    const { core, learnerId } = await withLearner();

    expect(await core.translationPreferences(learnerId)).toEqual({
      direction: "en-vi",
      level: "A2",
    });
  });

  it("remember the Learner's last direction and level", async () => {
    const { core, learnerId } = await withLearner();

    await core.setTranslationPreferences(learnerId, {
      direction: "vi-en",
      level: "B1",
    });

    expect(await core.translationPreferences(learnerId)).toEqual({
      direction: "vi-en",
      level: "B1",
    });
  });
});

async function withLearner() {
  const test = await createTestCore({ now });
  const learner = await test.core.ensureLearner(
    await test.signUp("lan@example.com"),
  );
  return { ...test, learnerId: learner.id };
}
