import { describe, expect, it } from "vitest";
import { SentenceDoneError } from ".";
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

describe("Translating a Sentence of a Passage", () => {
  it("is graded Đúng when it matches an answer, whatever its case, spaces and final punctuation", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "vi-en" },
      "  the MEETING   starts at nine!! ",
    );

    expect(result).toEqual({
      grade: "correct",
      attemptsLeft: 2,
      done: true,
      acceptedTranslations: ["The meeting starts at nine."],
    });
  });

  it("ignores any punctuation at the end, quotes and brackets too", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 1, direction: "vi-en" },
      "please be on time\")",
    );

    expect(result.grade).toBe("correct");
  });

  it("is not graded when it matches no answer, and hides the answers while tries are left", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "vi-en" },
      "The meeting begins at nine.",
    );

    expect(result).toEqual({
      grade: null,
      attemptsLeft: 2,
      done: false,
      acceptedTranslations: [],
    });
  });

  it("is only compared with answers in its own direction", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "en-vi" },
      "The meeting starts at nine.",
    );

    expect(result.grade).toBeNull();
  });

  it("is only compared with answers of its own Sentence", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "vi-en" },
      "Please be on time.",
    );

    expect(result.grade).toBeNull();
  });

  it("gets 3 tries, then shows the answers and takes no more", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const sentence = { passageId, position: 1, direction: "en-vi" } as const;

    await core.submitTranslation(learnerId, sentence, "Đến đúng giờ.");
    await core.submitTranslation(learnerId, sentence, "Hãy đến đúng giờ.");
    const last = await core.submitTranslation(learnerId, sentence, "Xin đến đúng giờ.");

    expect(last).toEqual({
      grade: null,
      attemptsLeft: 0,
      done: true,
      acceptedTranslations: ["Vui lòng đến đúng giờ!"],
    });
    await expect(
      core.submitTranslation(learnerId, sentence, "Vui lòng đến đúng giờ!"),
    ).rejects.toThrow(SentenceDoneError);
  });

  it("takes no more tries once graded Đúng", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const sentence = { passageId, position: 0, direction: "en-vi" } as const;

    await core.submitTranslation(learnerId, sentence, "Cuộc họp bắt đầu lúc chín giờ.");

    await expect(
      core.submitTranslation(learnerId, sentence, "Cuộc họp bắt đầu lúc chín giờ."),
    ).rejects.toThrow(SentenceDoneError);
  });

  it("is refused for a Passage that is not published", async () => {
    const { core, operator, learnerId, topicId } = await withPassage();
    const draftId = await operator.createPassage({
      level: "A2",
      length: "short",
      topicId,
      english: "Hello.",
      vietnamese: "Xin chào.",
    });

    await expect(
      core.submitTranslation(
        learnerId,
        { passageId: draftId, position: 0, direction: "en-vi" },
        "Xin chào.",
      ),
    ).rejects.toThrow(`No published Sentence 0 in Passage "${draftId}"`);
  });
});

/**
 * A Learner and a published A2 Passage at the Topic "Văn phòng", with three
 * Sentences.
 */
async function withPassage() {
  const test = await withLearner();
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  const operator = await test.core.asOperator(userId);
  const topic = (await test.core.listTopics()).find((t) => t.name === "Văn phòng")!;
  const passageId = await operator.createPassage({
    level: "A2",
    length: "short",
    topicId: topic.id,
    english: "The meeting starts at nine.\nPlease be on time!\nBring your notes.",
    vietnamese:
      "Cuộc họp bắt đầu lúc chín giờ.\nVui lòng đến đúng giờ!\nMang theo ghi chú.",
  });
  await operator.publishPassage(passageId);
  return { ...test, operator, topicId: topic.id, passageId };
}

async function withLearner() {
  const test = await createTestCore({ now });
  const learner = await test.core.ensureLearner(
    await test.signUp("lan@example.com"),
  );
  return { ...test, learnerId: learner.id };
}
