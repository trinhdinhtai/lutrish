import { describe, expect, it } from "vitest";
import {
  BlankTopicNameError,
  DuplicateTopicError,
  NotOperatorError,
  type Core,
} from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Topic", () => {
  it("starts with the shared Topics, by name", async () => {
    const { core } = await createTestCore({ now });

    const names = (await core.listTopics()).map((topic) => topic.name);

    expect(names).toEqual([
      "Bán hàng & Khách hàng",
      "Email & Giao tiếp",
      "Họp hành",
      "IT & Phần mềm",
      "Văn phòng",
    ]);
  });

  it("lets an Operator add a Topic to the shared list", async () => {
    const { core, operator } = await withOperator();

    await operator.createTopic("Tài chính & Kế toán");

    expect((await core.listTopics()).map((topic) => topic.name)).toContain(
      "Tài chính & Kế toán",
    );
  });

  it.each(["Họp hành", "  họp HÀNH  ", "Họp hành".normalize("NFD")])(
    "refuses a Topic named %j because the name is taken",
    async (name) => {
      const { core, operator } = await withOperator();

      await expect(operator.createTopic(name)).rejects.toThrow(
        DuplicateTopicError,
      );
      expect(await core.listTopics()).toHaveLength(5);
    },
  );

  it("gives a Learner no way to add a Topic", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    expect("createTopic" in core).toBe(false);
    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });

  it("refuses a Topic with a blank name", async () => {
    const { core, operator } = await withOperator();

    await expect(operator.createTopic("   ")).rejects.toThrow(BlankTopicNameError);
    expect(await core.listTopics()).toHaveLength(5);
  });

  it("lets an Operator give a Curated Deck a Topic", async () => {
    const { core, operator } = await withOperator();
    await core.importCuratedDecks([{ source: "deck.json", content: meetings }]);
    const meetingsTopic = await topicNamed(core, "Họp hành");

    await operator.setCuratedDeckTopic("hop-hanh", meetingsTopic.id);

    expect(await core.listCuratedDecks()).toEqual([
      expect.objectContaining({ slug: "hop-hanh", topic: meetingsTopic }),
    ]);
  });

  it("lets an Operator change a Curated Deck's Topic", async () => {
    const { core, operator } = await withOperator();
    await core.importCuratedDecks([{ source: "deck.json", content: meetings }]);
    const meetingsTopic = await topicNamed(core, "Họp hành");
    const officeTopic = await topicNamed(core, "Văn phòng");
    await operator.setCuratedDeckTopic("hop-hanh", meetingsTopic.id);

    await operator.setCuratedDeckTopic("hop-hanh", officeTopic.id);

    expect(await core.listCuratedDecks()).toEqual([
      expect.objectContaining({ slug: "hop-hanh", topic: officeTopic }),
    ]);
  });

  it("refuses to give a Topic to a Curated Deck that does not exist", async () => {
    const { core, operator } = await withOperator();
    const meetingsTopic = await topicNamed(core, "Họp hành");

    await expect(
      operator.setCuratedDeckTopic("no-such-deck", meetingsTopic.id),
    ).rejects.toThrow('No Curated Deck "no-such-deck"');
  });

  it("refuses to give a Curated Deck a Topic that does not exist", async () => {
    const { core, operator } = await withOperator();
    await core.importCuratedDecks([{ source: "deck.json", content: meetings }]);
    const missing = "00000000-0000-0000-0000-000000000000";

    await expect(
      operator.setCuratedDeckTopic("hop-hanh", missing),
    ).rejects.toThrow(`No Topic "${missing}"`);
  });
});

async function topicNamed(core: Core, name: string) {
  const topic = (await core.listTopics()).find((t) => t.name === name);
  if (!topic) throw new Error(`No Topic named ${name}`);
  return topic;
}

async function withOperator() {
  const test = await createTestCore({ now });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  return { ...test, operator: await test.core.asOperator(userId) };
}

const meetings = {
  slug: "hop-hanh",
  title: "Họp hành",
  description: "Từ vựng dùng trong các cuộc họp.",
  words: [
    {
      key: "agenda",
      term: "agenda",
      partOfSpeech: "n",
      meaning: "chương trình họp",
      ipa: "/əˈdʒendə/",
      example: "Let's look at the agenda.",
      exampleTranslation: "Hãy xem chương trình họp.",
    },
  ],
};
