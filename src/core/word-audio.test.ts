import { describe, expect, it } from "vitest";
import {
  createFakeWordAudio,
  createTestCore,
  deckFile,
  wordInput,
} from "./testing";

const now = new Date("2026-12-02T01:00:00Z");

/** A core with Word audio faked, and the published Deck "hop-hanh". */
async function setup(fake = createFakeWordAudio()) {
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  await test.importDecks(deckFile("hop-hanh", ["agenda", "minutes"]));
  /** The Words of "hop-hanh", as a Learner sees them. */
  const words = async () => (await test.core.getCuratedDeck("hop-hanh"))!.words;
  return { ...test, ...fake, words };
}

describe("Word audio", () => {
  it("speaks each Word in a British and an American accent", async () => {
    const { core, words, heard } = await setup();

    await core.generateWordAudio();

    const [agenda, minutes] = await words();
    expect(heard(agenda.audioUk)).toBe("uk:agenda");
    expect(heard(agenda.audioUs)).toBe("us:agenda");
    expect(heard(minutes.audioUk)).toBe("uk:minutes");
    expect(heard(minutes.audioUs)).toBe("us:minutes");
  });

  it("makes only the audio of the Words it is given", async () => {
    const { core, words, heard, spoken } = await setup();
    const [agenda] = await words();

    expect(await core.generateWordAudio([agenda.id])).toEqual({ made: 2, failed: 0 });

    const [spokenAgenda, minutes] = await words();
    expect(heard(spokenAgenda.audioUk)).toBe("uk:agenda");
    expect(minutes.audioUk).toBeNull();
    expect(spoken).toEqual(["uk:agenda", "us:agenda"]);
  });

  it("leaves a Word it cannot speak without audio, and makes it next time", async () => {
    let down = true;
    const { core, words, heard } = await setup(
      createFakeWordAudio({
        fail: (term, accent) => down && term === "agenda" && accent === "uk",
      }),
    );

    expect(await core.generateWordAudio()).toEqual({ made: 3, failed: 1 });
    const [agenda, minutes] = await words();
    expect(agenda.audioUk).toBeNull();
    expect(heard(agenda.audioUs)).toBe("us:agenda");
    expect(heard(minutes.audioUk)).toBe("uk:minutes");

    down = false;
    expect(await core.generateWordAudio()).toEqual({ made: 1, failed: 0 });
    expect(heard((await words())[0].audioUk)).toBe("uk:agenda");
  });

  it("speaks a term once for every Word that has it, whatever its case", async () => {
    const { core, importDecks, spoken, heard } = await setup();
    await core.generateWordAudio();
    await importDecks(
      deckFile("dat-cho", [], {
        words: [wordInput("Book", { partOfSpeech: "v" }), wordInput("book")],
      }),
    );

    await core.generateWordAudio();

    const [verb, noun] = (await core.getCuratedDeck("dat-cho"))!.words;
    expect(noun.audioUs).toBe(verb.audioUs);
    expect(heard(verb.audioUs)?.toLowerCase()).toBe("us:book");
    expect(spoken.filter((s) => s.toLowerCase() === "us:book")).toHaveLength(1);
  });

  it("speaks a Word again when an Operator changes its term, and only then", async () => {
    const { core, words, heard, signInOperator } = await setup();
    await core.generateWordAudio();
    const operator = await signInOperator();
    const [agenda, minutes] = await words();

    await operator.editLibraryWord(minutes.id, {
      ...wordInput("Minutes"),
      meaning: "biên bản",
    });
    await operator.editLibraryWord(agenda.id, wordInput("schedule"));

    const [schedule, edited] = await words();
    expect(edited.audioUk).toBe(minutes.audioUk);
    expect(schedule.audioUk).toBeNull();
    expect(schedule.audioUs).toBeNull();

    await core.generateWordAudio();
    const [spoken] = await words();
    expect(heard(spoken.audioUk)).toBe("uk:schedule");
    expect(heard(spoken.audioUs)).toBe("us:schedule");
  });
});
