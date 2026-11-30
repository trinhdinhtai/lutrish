import { describe, expect, it } from "vitest";
import { NotOperatorError } from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Operator", () => {
  it("refuses Operator actions for a Learner", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("lan@example.com");

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });

  it("lets an Operator list the Curated Decks with their Word count", async () => {
    const { core, signUp, setOperator } = await createTestCore({ now });
    const userId = await signUp("op@example.com");
    await core.importCuratedDecks([{ source: "deck.json", content: meetings }]);
    await setOperator("op@example.com", true);

    const operator = await core.asOperator(userId);

    expect(await operator.listCuratedDecks()).toEqual([
      expect.objectContaining({ title: "Họp hành", wordCount: 2 }),
    ]);
  });

  it("refuses Operator actions again once the flag is turned off", async () => {
    const { core, signUp, setOperator } = await createTestCore({ now });
    const userId = await signUp("op@example.com");
    await setOperator("op@example.com", true);

    await setOperator("op@example.com", false);

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });

  it("reports when no account has the email to flag", async () => {
    const { setOperator } = await createTestCore({ now });

    expect(await setOperator("nobody@example.com", true)).toBe(false);
  });

  it("finds the account to flag whatever the email's case", async () => {
    const { core, signUp, setOperator } = await createTestCore({ now });
    const userId = await signUp("op@example.com");

    expect(await setOperator("Op@Example.COM", true)).toBe(true);
    await expect(core.asOperator(userId)).resolves.toBeDefined();
  });

  it("refuses an account that does not exist", async () => {
    const { core } = await createTestCore({ now });

    await expect(core.asOperator("no-such-user")).rejects.toThrow(
      NotOperatorError,
    );
  });
});

const meetings = {
  slug: "hop-hanh",
  title: "Họp hành",
  description: "Từ vựng dùng trong các cuộc họp.",
  words: ["agenda", "minutes"].map((term) => ({
    key: term,
    term,
    partOfSpeech: "n",
    meaning: `nghĩa của ${term}`,
    ipa: `/${term}/`,
    example: `This is the ${term}.`,
    exampleTranslation: `Đây là ${term}.`,
  })),
};
