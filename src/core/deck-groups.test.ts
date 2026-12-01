import { describe, expect, it } from "vitest";
import { createTestCore, deckFile } from "./testing";

const now = new Date("2026-11-30T01:00:00Z");

/**
 * The TOEIC Course with published Decks, each `[slug, level]`, and an
 * Operator to give them Topics.
 */
async function setup(decks: [string, string][]) {
  const test = await createTestCore({ now });
  await test.importDecks(
    ...decks.map(([slug, level]) => deckFile(slug, ["agenda"], { level })),
  );
  const operator = await test.signInOperator();

  /** Gives the Deck `slug` the Topic `name`, created on first use. */
  async function setTopic(slug: string, name: string) {
    const topic =
      (await operator.listTopics()).find((t) => t.name === name) ??
      (await operator.createTopic(name));
    const deck = (await operator.getCuratedDeckSummary(slug))!;
    await operator.editCuratedDeck(slug, {
      title: deck.title,
      description: deck.description,
      level: deck.level,
      topicId: topic.id,
    });
  }

  /** The Course's groups, as Topic names (null for none) and Deck slugs. */
  async function groups(level?: string) {
    const result = await test.core.curatedDeckGroups({ course: "toeic", level });
    return {
      byTopic: result.byTopic,
      groups: result.groups.map((g) => [
        g.topic?.name ?? null,
        g.decks.map((d) => d.slug),
      ]),
    };
  }
  return { ...test, operator, setTopic, groups };
}

describe("Curated Decks of a Course grouped by Topic", () => {
  it("lists every Deck in one group, easiest level first, when no Deck has a Topic", async () => {
    const { groups } = await setup([
      ["b-hop-hanh", "550-784"],
      ["a-email", "550-784"],
      ["c-chao-hoi", "120-224"],
    ]);

    expect(await groups()).toEqual({
      byTopic: false,
      groups: [[null, ["c-chao-hoi", "a-email", "b-hop-hanh"]]],
    });
  });

  it("groups Decks by Topic name, with the Decks that have none last", async () => {
    const { groups, setTopic } = await setup([
      ["hop-hanh", "550-784"],
      ["email", "550-784"],
      ["an-uong", "120-224"],
      ["du-an", "225-549"],
      ["chao-hoi", "120-224"],
    ]);
    await setTopic("hop-hanh", "Công việc");
    await setTopic("email", "Công việc");
    await setTopic("du-an", "Công việc");
    await setTopic("an-uong", "Ăn uống");

    expect(await groups()).toEqual({
      byTopic: true,
      groups: [
        ["Ăn uống", ["an-uong"]],
        ["Công việc", ["du-an", "email", "hop-hanh"]],
        [null, ["chao-hoi"]],
      ],
    });
  });

  it("keeps grouping by Topic for one level, leaving out groups with no Deck of it", async () => {
    const { groups, setTopic } = await setup([
      ["hop-hanh", "550-784"],
      ["chao-hoi", "120-224"],
    ]);
    await setTopic("hop-hanh", "Công việc");

    expect(await groups("120-224")).toEqual({
      byTopic: true,
      groups: [[null, ["chao-hoi"]]],
    });
    expect(await groups("945-990")).toEqual({ byTopic: true, groups: [] });
  });

  it("only groups by Topic when a published Deck has one", async () => {
    const { operator, groups, setTopic } = await setup([
      ["hop-hanh", "550-784"],
      ["chao-hoi", "120-224"],
    ]);
    await setTopic("hop-hanh", "Công việc");
    await operator.hideCuratedDeck("hop-hanh");

    expect(await groups()).toEqual({
      byTopic: false,
      groups: [[null, ["chao-hoi"]]],
    });
  });

  it("has no groups for a Course with no published Deck, or no such Course", async () => {
    const { core, groups } = await setup([]);

    expect(await groups()).toEqual({ byTopic: false, groups: [] });
    expect(await core.curatedDeckGroups({ course: "khong-co" })).toEqual({
      byTopic: false,
      groups: [],
    });
  });
});
