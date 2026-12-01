import { describe, expect, it } from "vitest";
import { courseFile, createTestCore, deckFile } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Course", () => {
  it("is found by its slug, with its level scale", async () => {
    const { core } = await createTestCore({ now });
    await core.importContent({
      courses: [
        courseFile("toeic", { title: "TOEIC" }),
        courseFile("ielts", { title: "IELTS", levelScale: "ielts" }),
      ],
      decks: [],
    });

    expect(await core.getCourse("ielts")).toEqual({
      slug: "ielts",
      title: "IELTS",
      levelScale: "ielts",
      levels: ["4.0-4.5", "5.0-5.5", "6.0-6.5", "7.0-7.5", "8.0-9.0"],
    });
    expect(await core.getCourse("toefl")).toBeNull();
  });

  describe("Curated Decks", () => {
    async function setup() {
      const test = await createTestCore({ now });
      await test.core.importContent({
        courses: [
          courseFile("toeic"),
          courseFile("ielts", { levelScale: "ielts" }),
        ],
        decks: [
          deckFile("hop-hanh", ["agenda"], { level: "470-725" }),
          deckFile("email", ["attach"], { level: "220-465" }),
          deckFile("cong-so", ["office"], { level: "470-725" }),
          deckFile("moi-truong", ["climate"], { course: "ielts", level: "6.0-6.5" }),
        ],
      });
      return test;
    }

    const slugsOf = (decks: { slug: string }[]) => decks.map((d) => d.slug);

    it("are listed for one Course", async () => {
      const { core } = await setup();

      expect(slugsOf(await core.listCuratedDecks({ course: "toeic" }))).toEqual([
        "cong-so",
        "email",
        "hop-hanh",
      ]);
      expect(slugsOf(await core.listCuratedDecks({ course: "ielts" }))).toEqual([
        "moi-truong",
      ]);
    });

    it("are filtered by a level on their Course's scale", async () => {
      const { core } = await setup();

      expect(
        slugsOf(await core.listCuratedDecks({ course: "toeic", level: "470-725" })),
      ).toEqual(["cong-so", "hop-hanh"]);
      expect(
        await core.listCuratedDecks({ course: "toeic", level: "6.0-6.5" }),
      ).toEqual([]);
    });

    it("are shown only once published", async () => {
      const { core, setDeckState } = await setup();

      await setDeckState("hop-hanh", "draft");
      await setDeckState("email", "hidden");

      expect(slugsOf(await core.listCuratedDecks({ course: "toeic" }))).toEqual([
        "cong-so",
      ]);
      expect(await core.getCuratedDeck("hop-hanh")).toBeNull();
      expect(await core.getCuratedDeck("email")).toBeNull();
    });
  });
});
