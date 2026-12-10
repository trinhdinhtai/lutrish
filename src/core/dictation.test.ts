import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { DictationLessonDetails, DictationLineInput } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-10T08:00:00Z");

describe("Choosing a Dictation Lesson", () => {
  it("lists every Dictation Collection in order with how many lessons are published", async () => {
    const { core, addLesson } = await setUp();
    await addLesson({ title: "At the café" });
    await addLesson({ title: "On the bus" });
    await addLesson({ title: "Draft" }, "draft");
    await addLesson({ title: "Hidden" }, "hidden");

    const collections = await core.dictationCollections();

    expect(collections.map(({ name, lessonCount }) => [name, lessonCount])).toEqual([
      ["Hội thoại", 2],
      ["Truyện ngắn", 0],
      ["Luyện nghe kiểu TOEIC", 0],
      ["Luyện nghe kiểu IELTS", 0],
    ]);
  });

  it("lists the published lessons of a Collection, easiest first, with how many lines each has", async () => {
    const { core, addLesson } = await setUp();
    await addLesson({ title: "The interview", level: "B2" });
    await addLesson({ title: "At the café", level: "A2" }, "published", [line(), line({ english: "Bye." })]);
    await addLesson({ title: "Draft", level: "A1" }, "draft");
    await addLesson({ title: "Hidden", level: "A1" }, "hidden");

    const collection = await core.dictationCollection("hoi-thoai");

    expect(collection).toEqual({
      slug: "hoi-thoai",
      name: "Hội thoại",
      lessons: [
        { id: expect.any(String), title: "At the café", level: "A2", lineCount: 2 },
        { id: expect.any(String), title: "The interview", level: "B2", lineCount: 1 },
      ],
    });
  });

  it("knows no Dictation Collection by another slug", async () => {
    const { core } = await setUp();

    expect(await core.dictationCollection("khong-co")).toBeNull();
  });
});

describe("Opening a Dictation Lesson", () => {
  it("gives a published lesson with its lines in order", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const colour = { phrase: "colour", spelling: "color" };
    const id = await addLesson({ title: "At the café", level: "A2" }, "published", [
      line({ english: "Nice colour.", vietnamese: "Màu đẹp.", acceptedSpellings: [colour] }),
      line({ english: "Bye, Siobhan.", vietnamese: "Tạm biệt, Siobhan.", nameHints: ["Siobhan"] }),
    ]);

    expect(await core.openDictationLesson(learnerId, id)).toEqual({
      id,
      title: "At the café",
      level: "A2",
      collection: { slug: "hoi-thoai", name: "Hội thoại" },
      lines: [
        {
          position: 0,
          english: "Nice colour.",
          vietnamese: "Màu đẹp.",
          nameHints: [],
          acceptedSpellings: [colour],
          audio: expect.any(String),
        },
        {
          position: 1,
          english: "Bye, Siobhan.",
          vietnamese: "Tạm biệt, Siobhan.",
          nameHints: ["Siobhan"],
          acceptedSpellings: [],
          audio: expect.any(String),
        },
      ],
    });
  });

  it("says the lines in the accent the Learner chose", async () => {
    const { core, learnerId, addLesson, heard } = await setUp();
    const id = await addLesson({}, "published", [line({ english: "Bye.", voice: "male" })]);
    const says = async () => heard((await core.openDictationLesson(learnerId, id))!.lines[0].audio);

    await core.setAccent(learnerId, "uk");
    expect(await says()).toBe("uk:male:Bye.");

    await core.setAccent(learnerId, "us");
    expect(await says()).toBe("us:male:Bye.");
  });

  it("does not open a draft, a hidden or an unknown lesson", async () => {
    const { core, learnerId, addLesson } = await setUp();

    expect(await core.openDictationLesson(learnerId, await addLesson({}, "draft"))).toBeNull();
    expect(await core.openDictationLesson(learnerId, await addLesson({}, "hidden"))).toBeNull();
    expect(await core.openDictationLesson(learnerId, randomUUID())).toBeNull();
  });
});

/** A core with a Learner, and lessons an Operator adds to Hội thoại. */
async function setUp() {
  const fake = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  const learner = await test.core.ensureLearner(await test.signUp("learner@example.com"));

  async function addLesson(
    details: Partial<DictationLessonDetails> = {},
    state: "draft" | "published" | "hidden" = "published",
    lines = [line()],
  ) {
    const id = await operator.createDictationLesson({
      collectionId: talk.id,
      title: "At the café",
      level: "A2",
      ...details,
    });
    for (const input of lines) await operator.addDictationLine(id, input);
    await operator.generateDictationAudio(id);
    if (state !== "draft") expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
    if (state === "hidden") await operator.hideDictationLesson(id);
    return id;
  }

  return { ...test, ...fake, learnerId: learner.id, addLesson };
}

function line(overrides: Partial<DictationLineInput> = {}): DictationLineInput {
  return {
    speaker: "Anna",
    voice: "female",
    english: "Good morning.",
    vietnamese: "Chào buổi sáng.",
    nameHints: [],
    acceptedSpellings: [],
    ...overrides,
  };
}
