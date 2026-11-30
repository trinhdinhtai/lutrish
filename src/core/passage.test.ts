import { describe, expect, it } from "vitest";
import { NotOperatorError, type Core } from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Passage", () => {
  it("lets an Operator create a draft Passage split into Sentence pairs", async () => {
    const { core, operator } = await withOperator();
    const meetings = await topicNamed(core, "Họp hành");

    const id = await operator.createPassage({
      level: "A2",
      length: "short",
      topicId: meetings.id,
      english: "The meeting starts at nine. Please be on time!\nBring your notes.",
      vietnamese: "Cuộc họp bắt đầu lúc chín giờ. Vui lòng đến đúng giờ!\nMang theo ghi chú.",
    });

    expect(await operator.getPassage(id)).toEqual({
      id,
      level: "A2",
      length: "short",
      topic: meetings,
      state: "draft",
      english: [
        "The meeting starts at nine.",
        "Please be on time!",
        "Bring your notes.",
      ],
      vietnamese: [
        "Cuộc họp bắt đầu lúc chín giờ.",
        "Vui lòng đến đúng giờ!",
        "Mang theo ghi chú.",
      ],
    });
  });

  it("refuses to create a Passage with a Topic that does not exist", async () => {
    const { operator } = await withOperator();
    const missing = "00000000-0000-0000-0000-000000000000";

    await expect(
      operator.createPassage({
        level: "B1",
        length: "medium",
        topicId: missing,
        english: "Hello.",
        vietnamese: "Xin chào.",
      }),
    ).rejects.toThrow(`No Topic "${missing}"`);
  });

  it("gives a Learner no way to create a Passage", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    expect("createPassage" in core).toBe(false);
    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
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
