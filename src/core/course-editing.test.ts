import { describe, expect, it } from "vitest";
import { BlankTitleError, CourseHasDecksError, NotOperatorError } from ".";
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
