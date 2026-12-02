import { describe, expect, it } from "vitest";
import {
  BlankTitleError,
  CourseHasDecksError,
  LevelNotOnScaleError,
  NotOperatorError,
} from ".";
import { createTestCore, deckFile } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

async function withOperator() {
  const test = await createTestCore({ now });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  return { ...test, operator: await test.core.asOperator(userId) };
}

describe("Operator editing Courses", () => {
  it("is refused to a Learner, who has no Course actions", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
    expect(core).not.toHaveProperty("createCourse");
    expect(core).not.toHaveProperty("editCourse");
  });

  it("creates a Course Learners see, with an unaccented slug from its title", async () => {
    const { core, operator } = await withOperator();

    const course = await operator.createCourse({
      title: "  Mở rộng –  Nâng cao ",
      levelScale: "cefr",
    });

    expect(course).toEqual({
      slug: "mo-rong-nang-cao",
      title: "Mở rộng – Nâng cao",
      levelScale: "cefr",
      levels: ["A1", "A2", "B1", "B2", "C1", "C2"],
    });
    expect(await core.listCourses()).toEqual([course]);
  });

  it("gives Courses with the same title different slugs", async () => {
    const { operator } = await withOperator();

    const first = await operator.createCourse({ title: "IELTS", levelScale: "ielts" });
    const second = await operator.createCourse({ title: "IELTS", levelScale: "ielts" });

    expect([first.slug, second.slug]).toEqual(["ielts", "ielts-2"]);
  });

  it("never gives a Course a slug the Operator pages use", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "Mới", levelScale: "cefr" });

    expect(course.slug).toBe("moi-2");
  });

  it("makes a slug for a title with no letters", async () => {
    const { operator } = await withOperator();

    const course = await operator.createCourse({ title: "★", levelScale: "cefr" });

    expect(course.slug).toBe("khoa-hoc");
  });

  it("refuses a Course with a blank title", async () => {
    const { core, operator } = await withOperator();

    await expect(
      operator.createCourse({ title: "   ", levelScale: "cefr" }),
    ).rejects.toThrow(BlankTitleError);
    expect(await core.listCourses()).toEqual([]);
  });

  it("renames a Course and keeps its slug", async () => {
    const { core, operator } = await withOperator();
    await operator.createCourse({ title: "TOEIC", levelScale: "toeic" });

    await operator.editCourse("toeic", { title: "TOEIC Listening & Reading", levelScale: "toeic" });

    expect(await core.getCourse("toeic")).toMatchObject({
      slug: "toeic",
      title: "TOEIC Listening & Reading",
    });
  });

  it("changes the level scale of a Course with no Decks", async () => {
    const { core, operator } = await withOperator();
    await operator.createCourse({ title: "Học thuật", levelScale: "cefr" });

    await operator.editCourse("hoc-thuat", { title: "Học thuật", levelScale: "ielts" });

    expect(await core.getCourse("hoc-thuat")).toMatchObject({ levelScale: "ielts" });
  });

  it("keeps the level scale of a Course that has Decks", async () => {
    const { core, operator, importDecks } = await withOperator();
    await importDecks(deckFile("hop-hanh"));

    await expect(
      operator.editCourse("toeic", { title: "TOEIC", levelScale: "cefr" }),
    ).rejects.toThrow(CourseHasDecksError);
    expect(await core.getCourse("toeic")).toMatchObject({ levelScale: "toeic" });
  });

  it("refuses a blank title or a missing Course when editing", async () => {
    const { operator } = await withOperator();
    await operator.createCourse({ title: "TOEIC", levelScale: "toeic" });

    await expect(
      operator.editCourse("toeic", { title: " ", levelScale: "toeic" }),
    ).rejects.toThrow(BlankTitleError);
    await expect(
      operator.editCourse("toefl", { title: "TOEFL", levelScale: "toeic" }),
    ).rejects.toThrow('No Course "toefl"');
  });
});

describe("Operator editing Curated Decks", () => {
  const details = {
    title: "Họp hành & Đàm phán",
    description: "  Từ vựng cho cuộc họp. ",
    level: "550-784",
    topicKey: null,
  };

  async function withCourse() {
    const test = await withOperator();
    await test.operator.createCourse({ title: "TOEIC", levelScale: "toeic" });
    return test;
  }

  it("is refused to a Learner, who has no Deck actions", async () => {
    const { core } = await createTestCore({ now });

    for (const action of [
      "createDraftDeck",
      "editCuratedDeck",
      "publishCuratedDeck",
      "hideCuratedDeck",
      "deleteDraftDeck",
    ]) {
      expect(core).not.toHaveProperty(action);
    }
  });

  it("creates a draft Deck in a Course, which Learners do not see", async () => {
    const { core, operator } = await withCourse();

    const slug = await operator.createDraftDeck("toeic", details);

    expect(slug).toBe("hop-hanh-dam-phan");
    expect(await operator.listCuratedDecks({ course: "toeic" })).toEqual([
      {
        slug,
        title: "Họp hành & Đàm phán",
        description: "Từ vựng cho cuộc họp.",
        course: { slug: "toeic", title: "TOEIC" },
        level: "550-784",
        state: "draft",
        topic: null,
        wordCount: 0,
      },
    ]);
    expect(await core.listCuratedDecks({ course: "toeic" })).toEqual([]);
    expect(await core.getCuratedDeck(slug)).toBeNull();
  });

  it("gives a Deck a slug no other Deck has", async () => {
    const { operator, importDecks } = await withCourse();
    await importDecks(deckFile("hop-hanh-dam-phan"));

    expect(await operator.createDraftDeck("toeic", details)).toBe(
      "hop-hanh-dam-phan-2",
    );
  });

  it("refuses a Deck with a blank title, a level off its Course's scale, a Topic not on the Vocabulary Topic list or a missing Course", async () => {
    const { operator } = await withCourse();

    await expect(
      operator.createDraftDeck("toeic", { ...details, title: " " }),
    ).rejects.toThrow(BlankTitleError);
    await expect(
      operator.createDraftDeck("toeic", { ...details, level: "B1" }),
    ).rejects.toThrow(LevelNotOnScaleError);
    await expect(operator.createDraftDeck("toefl", details)).rejects.toThrow(
      'No Course "toefl"',
    );
    await expect(
      operator.createDraftDeck("toeic", { ...details, topicKey: "hop-hanh" }),
    ).rejects.toThrow('No Vocabulary Topic "hop-hanh"');
    expect(await operator.listCuratedDecks()).toEqual([]);
  });

  it("edits a Deck's title, description, level and Vocabulary Topic, keeping its slug", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);

    await operator.editCuratedDeck(slug, {
      title: "Đàm phán",
      description: "Thương lượng hợp đồng.",
      level: "785-944",
      topicKey: "cong-viec",
    });

    const summary = {
      slug: "hop-hanh-dam-phan",
      title: "Đàm phán",
      description: "Thương lượng hợp đồng.",
      level: "785-944",
      topic: { key: "cong-viec", name: "Công việc" },
    };
    expect(await operator.getCuratedDeckSummary(slug)).toMatchObject(summary);
    await operator.publishCuratedDeck(slug);
    expect(await core.listCuratedDecks()).toEqual([
      expect.objectContaining(summary),
    ]);
  });

  it("takes a Topic off a Deck", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", {
      ...details,
      topicKey: "cong-viec",
    });

    await operator.editCuratedDeck(slug, details);

    expect(await operator.getCuratedDeckSummary(slug)).toMatchObject({
      topic: null,
    });
  });

  it("refuses edits with a level off the scale, a Topic not on the vocabulary list or a missing Deck", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    // Translation practice Topics are not Vocabulary Topics.
    const [passageTopic] = await core.listTopics();

    await expect(
      operator.editCuratedDeck(slug, { ...details, level: "6.0-6.5" }),
    ).rejects.toThrow(LevelNotOnScaleError);
    await expect(
      operator.editCuratedDeck(slug, { ...details, topicKey: "khac" }),
    ).rejects.toThrow('No Vocabulary Topic "khac"');
    await expect(
      operator.editCuratedDeck(slug, { ...details, topicKey: passageTopic.id }),
    ).rejects.toThrow(`No Vocabulary Topic "${passageTopic.id}"`);
    await expect(
      operator.editCuratedDeck("no-such-deck", details),
    ).rejects.toThrow('No Curated Deck "no-such-deck"');
  });

  it("publishes a draft Deck for Learners", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);

    await operator.publishCuratedDeck(slug);

    expect(await core.listCuratedDecks({ course: "toeic" })).toEqual([
      expect.objectContaining({ slug, state: "published" }),
    ]);
    expect(await core.getCuratedDeck(slug)).not.toBeNull();
  });

  it("hides a published Deck from its Course, and publishes it again", async () => {
    const { core, operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.publishCuratedDeck(slug);

    await operator.hideCuratedDeck(slug);

    expect(await core.listCuratedDecks({ course: "toeic" })).toEqual([]);
    expect(await core.getCuratedDeck(slug)).toBeNull();
    expect(await operator.getCuratedDeckSummary(slug)).toMatchObject({
      state: "hidden",
    });

    await operator.publishCuratedDeck(slug);

    expect(await core.getCuratedDeck(slug)).not.toBeNull();
  });

  it("does not hide a draft Deck", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);

    await expect(operator.hideCuratedDeck(slug)).rejects.toThrow(
      `Curated Deck "${slug}" is draft`,
    );
  });

  it("deletes a draft Deck and leaves other Decks as they are", async () => {
    const { operator, importDecks } = await withCourse();
    await importDecks(deckFile("hop-hanh", ["agenda"]));
    const slug = await operator.createDraftDeck("toeic", details);

    await operator.deleteDraftDeck(slug);

    expect(await operator.getCuratedDeckSummary(slug)).toBeNull();
    expect(await operator.listCuratedDecks()).toEqual([
      expect.objectContaining({ slug: "hop-hanh", wordCount: 1 }),
    ]);
  });

  it("does not delete a Deck that was published", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.publishCuratedDeck(slug);

    await expect(operator.deleteDraftDeck(slug)).rejects.toThrow(
      `Curated Deck "${slug}" is published, not draft`,
    );
    await operator.hideCuratedDeck(slug);
    await expect(operator.deleteDraftDeck(slug)).rejects.toThrow(
      `Curated Deck "${slug}" is hidden, not draft`,
    );
    expect(await operator.getCuratedDeckSummary(slug)).not.toBeNull();
  });

  it("does nothing when the draft Deck is already deleted", async () => {
    const { operator } = await withCourse();
    const slug = await operator.createDraftDeck("toeic", details);
    await operator.deleteDraftDeck(slug);

    await expect(operator.deleteDraftDeck(slug)).resolves.toBeUndefined();
  });
});
