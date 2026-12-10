import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DictationLineNotRightError, type DictationLessonDetails, type DictationLineInput } from ".";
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
      progress: { run: 1, completions: 0, outcomes: [null, null] },
      nextLessonId: null,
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

  it("tells the published lesson after it in its Collection", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const last = await addLesson({ level: "B2" });
    const first = await addLesson({ level: "A1" });
    const second = await addLesson({ level: "A2" });
    await addLesson({ level: "B1" }, "hidden");
    const next = async (id: string) => (await core.openDictationLesson(learnerId, id))!.nextLessonId;

    expect(await next(first)).toBe(second);
    expect(await next(second)).toBe(last);
    expect(await next(last)).toBeNull();
  });

  it("does not open a draft, a hidden or an unknown lesson", async () => {
    const { core, learnerId, addLesson } = await setUp();

    expect(await core.openDictationLesson(learnerId, await addLesson({}, "draft"))).toBeNull();
    expect(await core.openDictationLesson(learnerId, await addLesson({}, "hidden"))).toBeNull();
    expect(await core.openDictationLesson(learnerId, randomUUID())).toBeNull();
  });
});

describe("Keeping a Dictation Run", () => {
  it("keeps a line typed right, as Dictation grades it, for the next visit", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const lessonId = await addLesson({}, "published", [line({ english: "It's Anna." }), line({ english: "Bye." })]);

    const saved = await core.saveDictationLine(
      learnerId,
      { lessonId, run: 1, position: 0 },
      { outcome: "typed-right", typed: "its anna" },
    );

    expect(saved).toEqual({ run: 1, completions: 0, outcomes: ["typed-right", null] });
    expect((await core.openDictationLesson(learnerId, lessonId))!.progress).toEqual(saved);
  });

  it("refuses a line typed wrong as typed right", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const lessonId = await addLesson({}, "published", [line({ english: "It's Anna." })]);

    await expect(
      core.saveDictationLine(
        learnerId,
        { lessonId, run: 1, position: 0 },
        { outcome: "typed-right", typed: "it is anna" },
      ),
    ).rejects.toThrow(DictationLineNotRightError);

    expect((await core.openDictationLesson(learnerId, lessonId))!.progress.outcomes).toEqual([null]);
  });

  it("keeps the first outcome of a line", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two.", "Three."]);

    await saveSeen(0);
    await saveRight(0, "one");
    await saveRight(1, "two");
    await saveSeen(1);

    expect((await progress()).outcomes).toEqual(["answer-seen", "typed-right", null]);
  });

  it("leaves the lines jumped over not done", async () => {
    const { saveRight, progress } = await startLesson(["One.", "Two.", "Three."]);

    await saveRight(2, "three");

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: [null, null, "typed-right"] });
  });

  it("completes the run once no line is left", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two."]);

    await saveRight(1, "two");
    expect(await saveSeen(0)).toEqual({ run: 1, completions: 1, outcomes: ["answer-seen", "typed-right"] });

    expect(await progress()).toEqual({ run: 1, completions: 1, outcomes: ["answer-seen", "typed-right"] });
  });

  it("redoes the whole lesson in a new run, and counts it once completed again", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two."]);
    await saveSeen(0);
    await saveSeen(1);

    await saveRight(0, "one", 2);
    expect(await progress()).toEqual({ run: 2, completions: 1, outcomes: ["typed-right", null] });

    await saveRight(1, "two", 2);
    expect(await progress()).toEqual({ run: 2, completions: 2, outcomes: ["typed-right", "typed-right"] });
  });

  it("begins no new run when a line of a completed one is saved again", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One."]);
    const saved = await saveRight(0, "one");

    expect(await saveRight(0, "one")).toEqual(saved);
    expect(await saveSeen(0)).toEqual(saved);
    expect(await progress()).toEqual(saved);
  });

  it("saves nothing in a completed run once the next is under way, and tells of that one", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two."]);
    await saveRight(0, "one");
    await saveRight(1, "two");
    const underWay = await saveRight(0, "one", 2);

    expect(await saveSeen(1, 1)).toEqual(underWay);
    expect(await progress()).toEqual({ run: 2, completions: 1, outcomes: ["typed-right", null] });
  });

  it("refuses a run other than the one under way or the next", async () => {
    const { saveRight, progress } = await startLesson(["One.", "Two."]);

    await expect(saveRight(0, "one", 2)).rejects.toThrow("Cannot begin run 2");
    await expect(saveRight(0, "one", 0)).rejects.toThrow("Cannot begin run 0");
    await saveRight(0, "one");
    await expect(saveRight(1, "two", 2)).rejects.toThrow("Cannot begin run 2");

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: ["typed-right", null] });
  });

  it("keeps the progress of a lesson hidden and published again, but saves nothing while it is hidden", async () => {
    const { operator, lessonId, saveRight, progress } = await startLesson(["One.", "Two."]);
    await saveRight(0, "one");

    await operator.hideDictationLesson(lessonId);
    expect(await saveRight(1, "two")).toBeNull();
    await operator.publishDictationLesson(lessonId);

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: ["typed-right", null] });
  });

  it("knows no line past the end of the lesson", async () => {
    const { saveSeen } = await startLesson(["One."]);

    await expect(saveSeen(1)).rejects.toThrow("No Dictation Line at position 1");
  });

  it("keeps each Learner's run apart", async () => {
    const { core, signUp, lessonId, saveRight } = await startLesson(["One.", "Two."]);
    const other = await core.ensureLearner(await signUp("other@example.com"));

    await saveRight(0, "one");

    expect((await core.openDictationLesson(other.id, lessonId))!.progress.outcomes).toEqual([null, null]);
  });

  it("changes neither the Streak nor the Studied Days", async () => {
    const { core, learnerId, saveRight } = await startLesson(["One."]);
    const before = await core.progress(learnerId);

    await saveRight(0, "one");

    expect(await core.progress(learnerId)).toEqual(before);
  });
});

/** A Learner with a published lesson of these lines open. */
async function startLesson(english: string[]) {
  const test = await setUp();
  const { core, learnerId } = test;
  const lessonId = await test.addLesson({}, "published", english.map((text) => line({ english: text })));
  return {
    ...test,
    lessonId,
    saveRight: (position: number, typed: string, run = 1) =>
      core.saveDictationLine(learnerId, { lessonId, run, position }, { outcome: "typed-right", typed }),
    saveSeen: (position: number, run = 1) =>
      core.saveDictationLine(learnerId, { lessonId, run, position }, { outcome: "answer-seen" }),
    progress: async () => (await core.openDictationLesson(learnerId, lessonId))!.progress,
  };
}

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

  return { ...test, ...fake, operator, learnerId: learner.id, addLesson };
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
