import { describe, expect, it } from "vitest";
import {
  LibraryWordExistsError,
  LibraryWordHasCardsError,
  LibraryWordInputError,
  NotOperatorError,
} from ".";
import { createTestCore, deckFile, wordInput } from "./testing";

const now = new Date("2026-11-30T01:00:00Z");

/**
 * An Operator with the published Decks "hop-hanh" and "email", which share
 * "agenda", and an empty draft Deck "nhap".
 */
async function setup() {
  const test = await createTestCore({ now });
  await test.importDecks(
    deckFile("hop-hanh", ["agenda", "minutes"], { title: "Họp hành" }),
    deckFile("email", ["inbox", "agenda"], { title: "Email" }),
  );
  const operator = await test.signInOperator();
  await operator.createDraftDeck("toeic", {
    title: "Nhap",
    description: "",
    level: "550-784",
    topicKey: null,
  });
  /** The id of the Library Word `term` (a noun). */
  const idOf = async (term: string) =>
    (await operator.findLibraryWord(term, "n"))!.id;
  return { ...test, operator, idOf };
}

describe("Operator editing Library Words", () => {
  it("is refused to a Learner", async () => {
    const { core, signUp } = await setup();
    const userId = await signUp("lan@example.com");

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
    for (const action of [
      "getLibraryWord",
      "editLibraryWord",
      "deleteLibraryWord",
    ]) {
      expect(core).not.toHaveProperty(action);
    }
  });

  it("shows a Library Word with the Decks that have it, whatever their state", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");
    await operator.addWordToDeck("nhap", agenda);

    expect(await operator.getLibraryWord(agenda)).toEqual({
      word: { id: agenda, ...wordInput("agenda") },
      decks: [
        {
          slug: "email",
          title: "Email",
          course: { slug: "toeic", title: "TOEIC" },
          state: "published",
        },
        {
          slug: "hop-hanh",
          title: "Họp hành",
          course: { slug: "toeic", title: "TOEIC" },
          state: "published",
        },
        {
          slug: "nhap",
          title: "Nhap",
          course: { slug: "toeic", title: "TOEIC" },
          state: "draft",
        },
      ],
      hasCards: false,
    });
    expect(await operator.getLibraryWord(crypto.randomUUID())).toBeNull();
  });

  it("edits a Library Word, tidied, for every Deck that has it", async () => {
    const { core, operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    await operator.editLibraryWord(agenda, {
      ...wordInput("agenda"),
      term: " Agenda ",
      meaning: "  chương trình  họp ",
    });

    const edited = { id: agenda, ...wordInput("agenda"), term: "Agenda", meaning: "chương trình họp" };
    expect((await operator.getLibraryWord(agenda))?.word).toEqual(edited);
    expect((await core.getCuratedDeck("email"))?.words[1]).toEqual(edited);
  });

  it("refuses an edit that makes a Word the library has, or leaves a field blank", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    const clash = operator.editLibraryWord(agenda, wordInput("minutes"));
    await expect(clash).rejects.toThrow(LibraryWordExistsError);
    await expect(clash).rejects.toMatchObject({ word: { id: await idOf("minutes") } });
    await expect(
      operator.editLibraryWord(agenda, { ...wordInput("agenda"), meaning: " " }),
    ).rejects.toThrow(LibraryWordInputError);
    expect((await operator.getLibraryWord(agenda))?.word).toEqual({
      id: agenda,
      ...wordInput("agenda"),
    });
  });

  it("deletes a Library Word no Learner has a Card for, taking it out of its Decks", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    await operator.deleteLibraryWord(agenda);

    expect(await operator.getLibraryWord(agenda)).toBeNull();
    expect(await operator.findLibraryWord("agenda", "n")).toBeNull();
    expect((await operator.deckWords("email")).map((w) => w.term)).toEqual(["inbox"]);
  });

  it("can't delete a Library Word a Learner has a Card for", async () => {
    const { core, operator, signUp, idOf } = await setup();
    const agenda = await idOf("agenda");
    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    await core.enroll(learner.id, "hop-hanh");
    await core.rate(learner.id, agenda, "good");

    expect((await operator.getLibraryWord(agenda))?.hasCards).toBe(true);
    await expect(operator.deleteLibraryWord(agenda)).rejects.toThrow(
      LibraryWordHasCardsError,
    );
    expect(await operator.getLibraryWord(agenda)).toMatchObject({
      word: { id: agenda },
      decks: [{ slug: "email" }, { slug: "hop-hanh" }],
    });
    expect(await core.reviewHistory(learner.id, agenda)).toHaveLength(1);
  });
});
