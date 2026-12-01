import { describe, expect, it } from "vitest";
import { courseFile, createTestCore } from "./testing";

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
});
